"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GoArrowLeft, GoPlus } from "react-icons/go";
import { FaPencil } from "react-icons/fa6";
import { FiTrash2 } from "react-icons/fi";
import { IoChevronDown } from "react-icons/io5";
import styles from "@/components/leads/leads-details/LeadsDetails.module.css";
import CustomPopup from "@/common-components/custom-popup/CustomPopup";
import { useRouter } from "next/router";
import { useDispatch, useSelector } from "react-redux";
import {
  selectIsPopupVisble,
  setIsPopupVisible,
} from "@/redux/slices/popupSlice";
import AddCurrentServiceForm from "./leads-form/add-current-service-form/AddCurrentServiceForm";
import AddContactForm from "./leads-form/add-contact-form/AddContactForm";
import AddOurService from "./leads-form/add-our-service/AddOurService";
import AddDocumentForm from "./leads-form/add-document-form/AddDocumentForm";
import EditDetailForm from "./leads-form/edit-detail-form/EditDetailForm";
import {
  useContactandServicePlanDeleteMutation,
  useGetDdDataQuery,
  useGetSingleLeadDeatilsQuery,
  useLeadDocumentDeleteMutation,
  useUpdateLeadMutation,
  useCheckLeadDomainQuery,
} from "@/redux/apis/leadsApi";
import { useToast } from "@/custom-hooks/toast/ToastProvider";
import usePermissions from "@/custom-hooks/permissions/usePermissions";
import { ImAttachment } from "react-icons/im";
import { BiTrash } from "react-icons/bi";

const leadModuleKeyFromSource = (lead) => {
  const source = String(
    lead?.lead_source || lead?.source || lead?.type || "",
  ).toLowerCase();

  if (
    source.includes("justdial") ||
    source.includes("just dial") ||
    source === "jd" ||
    source.includes("jd lead") ||
    source.includes("jd_lead")
  ) {
    return "jd_leads";
  }

  if (source.includes("exhibit")) return "exhibition_leads";
  return "leads";
};

const displayValue = (value) =>
  value === null || value === undefined || value === "" ? "-" : value;

const EMPTY_LEAD_DATA = {};

const formatDate = (value) => {
  if (!value) return "-";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
};

const formatActivityTime = (value) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const diffInSeconds = Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 1000),
  );
  if (diffInSeconds < 60) return "Just now";

  const diffInMinutes = Math.floor(diffInSeconds / 60);
  if (diffInMinutes < 60) {
    return `${diffInMinutes} minute${diffInMinutes === 1 ? "" : "s"} ago`;
  }

  const diffInHours = Math.floor(diffInMinutes / 60);
  if (diffInHours < 24) {
    return `${diffInHours} hour${diffInHours === 1 ? "" : "s"} ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 30) {
    return `${diffInDays} day${diffInDays === 1 ? "" : "s"} ago`;
  }

  const diffInMonths = Math.floor(diffInDays / 30);
  if (diffInMonths < 12) {
    return `${diffInMonths} month${diffInMonths === 1 ? "" : "s"} ago`;
  }

  const diffInYears = Math.floor(diffInMonths / 12);
  return `${diffInYears} year${diffInYears === 1 ? "" : "s"} ago`;
};

const activityText = (value) => (typeof value === "string" ? value.trim() : "");

const activityTitle = (activity) => {
  const display = activityText(activity?.display);
  const title = activityText(activity?.title);
  const text = activityText(activity?.text);
  const highlight = activityText(activity?.highlight);
  let primary =
    display ||
    text ||
    title ||
    String(activity?.type || "")
      .replace(/[_-]+/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());

  if (highlight && primary.endsWith(highlight)) {
    primary = primary.slice(0, -highlight.length).replace(/[\s,]+$/, "");
  }

  return primary || "Activity";
};

const getActivityDetail = (activity) => {
  const highlight = activityText(activity?.highlight);
  if (highlight) return highlight;
  if (typeof activity?.detail === "string") return activity.detail;
  if (typeof activity?.description === "string") return activity.description;
  if (typeof activity?.details === "string") return activity.details;

  if (activity?.details && typeof activity.details === "object") {
    const values = Object.values(activity.details).filter(
      (value) => value !== null && value !== undefined && value !== "",
    );
    return values.join(", ");
  }

  return "";
};

const getActivityTime = (activity) => {
  const timeAgo = activityText(activity?.time_ago);
  if (timeAgo) return timeAgo;
  return formatActivityTime(activity?.at || activity?.created_at);
};

const ActivityIcon = ({ icon, type }) => {
  const iconName = String(icon || type || "").toLowerCase();

  if (iconName.includes("phone") || iconName.includes("follow")) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M22 16.92v3a2 2 0 0 1-2.18 2A19.79 19.79 0 0 1 3.09 5.18 2 2 0 0 1 5.08 3h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.69 2.8a2 2 0 0 1-.45 2.11L9 10.94a16 16 0 0 0 6.06 6.06l1.31-1.31a2 2 0 0 1 2.11-.45c.9.33 1.84.56 2.8.69A2 2 0 0 1 22 16.92z"></path>
      </svg>
    );
  }

  if (
    iconName.includes("user") ||
    iconName.includes("contact") ||
    iconName.includes("created")
  ) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
        <circle cx="9" cy="7" r="4"></circle>
        <path d="M19 8v6M16 11h6"></path>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M20 6 9 17l-5-5"></path>
    </svg>
  );
};

const formatDateTimeInput = (value) => {
  if (!value) return "";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const pad = (num) => String(num).padStart(2, "0");

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

const getDomainType = (domain) => {
  const type = String(domain.domain_type || "")
    .trim()
    .toLowerCase();

  if (type === "existing" || type === "already have domain") {
    return "existing";
  }
  if (type === "new" || type === "need new domain") {
    return "new";
  }
  if (
    type === "no-domain" ||
    type === "no_domain" ||
    type === "no domain" ||
    type === "none"
  ) {
    return "no-domain";
  }

  if (!domain.domain) return "no-domain";
  return domain.domain_period || domain.domain_start || domain.domain_end
    ? "new"
    : "existing";
};

const createLeadFormData = (leadData) => {
  const leadDomain = leadData.domain || {};
  const services = Array.isArray(leadData.services) ? leadData.services : [];

  return {
    customer_detail: {
      salutation: leadData.salutation || "",
      name: leadData.name || "",
      designation: leadData.designation || "",
      email: leadData.email || "",
      mobile_code: leadData.mobile_code || "91",
      mobile: leadData.mobile || "",
      company_name: leadData.company_name || "",
      industry: leadData.industry || "",
      no_of_employees: leadData.no_of_employees ?? "",
      gstin: leadData.gstin || "",
      business_type: leadData.business_type || "",
    },
    address_information: {
      mailing_address: leadData.mailing_address || "",
      country: leadData.country || "",
      state: leadData.state || "",
      city: leadData.city || "",
      pincode: leadData.pincode || "",
    },
    domain: {
      domain_type: getDomainType(leadDomain),
      domain: leadDomain.domain || "",
      domain_period: leadDomain.domain_period || "",
      domain_rate: leadDomain.domain_rate ?? "",
      sac: leadData.sac ?? leadDomain.sac ?? "",
      domain_start: leadDomain.domain_start?.slice(0, 10) || "",
      domain_end: leadDomain.domain_end?.slice(0, 10) || "",
      domain_renewal_date: leadDomain.domain_renewal_date?.slice(0, 10) || "",
    },
    current_service_info: services
      .filter(
        (service) =>
          service.is_info === true ||
          service.is_info === 1 ||
          service.is_info === "1",
      )
      .map((service) => ({
        domain: service.domain || "",
        provider_id: service.provider_id || service.provider_name || "",
        plan_id: service.plan_id || service.plan_name || "",
        quantity: service.quantity ?? "",
        rate: service.rate ?? "",
        renewal_date: service.renewal_date?.slice(0, 10) || "",
      })),
    our_service_plan_detail: services
      .filter(
        (service) =>
          service.is_info !== true &&
          service.is_info !== 1 &&
          service.is_info !== "1",
      )
      .map((service) => ({
        provider_id: service.provider_id ?? null,
        plan_id: service.plan_id ?? null,
        quote_period: service.quote_period || "",
        sku: service.sku || "",
        quantity: service.quantity ?? null,
        rate: service.rate ?? "",
      })),
    additional_contact: Array.isArray(leadData.contacts)
      ? leadData.contacts.map((contact) => ({
          name: contact.name || "",
          designation: contact.designation || "",
          email: contact.email || "",
          mobile: contact.mobile || "",
        }))
      : [],
    lead_specification: {
      lead_priority: leadData.lead_priority || "",
      lead_status: leadData.lead_status || "",
      lead_bifurcation: leadData.lead_bifurcation || "",
      lead_source: leadData.lead_source || "",
      assigned_to: leadData.assigned_to || "",
    },
    follow_up_detail: {
      follow_up_date: formatDateTimeInput(leadData.follow_up_date),
      follow_up_note: leadData.follow_up_note || "",
      follow_up_type: String(
        leadData?.follow_up_type || leadData?.follow_up_type_label || "",
      )
        .trim()
        .toLowerCase(),

      meeting_link: leadData?.meeting_link || "",
    },
    document_detail: {
      document_type: "PAN Card",
      files: [],
    },
    documents: [],
  };
};

const fileNameFromDocument = (item) => {
  if (item && typeof item === "object" && item.name) return item.name;

  const url = typeof item === "string" ? item : item?.url || "";
  const last = url.split("?")[0].split("/").pop() || "document";

  try {
    return decodeURIComponent(last);
  } catch {
    return last;
  }
};

const fetchStoredDocument = async (item) => {
  const url = typeof item === "string" ? item : item?.url;
  const name = fileNameFromDocument(item);

  if (!url) {
    throw new Error(`Could not read ${name}`);
  }

  const response = await fetch(
    `/api/lead-document?url=${encodeURIComponent(url)}`,
  );

  if (!response.ok) {
    throw new Error(`Could not read ${name}`);
  }

  const blob = await response.blob();

  return new File([blob], name, {
    type: blob.type || "application/octet-stream",
  });
};

export default function LeadDetail() {
  const { showToast } = useToast();
  const dispatch = useDispatch();
  const router = useRouter();
  const { canView, canAdd, canEdit, canDelete } = usePermissions();
  const isPopupVisible = useSelector(selectIsPopupVisble);
  const [editingItem, setEditingItem] = useState(null);
  const selectedDocumentFilesRef = useRef(new Map());
  const [formData, setFormData] = useState({
    customer_detail: {
      salutation: "",
      name: "",
      designation: "",
      email: "",
      mobile_code: "91",
      mobile: "",
      company_name: "",
      industry: "",
      no_of_employees: "",
      gstin: "",
      business_type: "new",
    },
    address_information: {
      mailing_address: "",
      country: "",
      state: "",
      city: "",
      pincode: "",
    },
    domain: {
      domain_type: "no-domain",
      domain: "",
      domain_period: "",
      domain_rate: null,
      sac: "",
      domain_start: "",
      domain_end: "",
      domain_renewal_date: "",
    },
    current_service_info: [
      {
        domain: "",
        provider_id: "",
        plan_id: "",
        quantity: "",
        rate: "",
        renewal_date: "",
      },
    ],
    our_service_plan_detail: [
      {
        provider_id: null,
        plan_id: null,
        quote_period: "",
        sku: "",
        quantity: null,
        rate: "",
      },
    ],
    additional_contact: [
      {
        name: "",
        designation: "",
        email: "",
        mobile: "",
      },
    ],
    lead_specification: {
      lead_priority: "",
      lead_status: "",
      lead_bifurcation: "",
      lead_source: "",
      assigned_to: "",
    },
    follow_up_detail: {
      follow_up_type: "",
      meeting_link: "",
      follow_up_date: "",
      follow_up_note: "",
    },
    document_detail: {
      document_type: "PAN Card",
      files: [],
    },
    documents: [],
  });
  const [deleteInfo, setDeleteInfo] = useState({
    lead_id: "",
    id: "",
    type: "",
    idx: "",
  });
  console.log(deleteInfo);

  console.log(formData);

  const { data: getLeadDeatils } = useGetSingleLeadDeatilsQuery(
    {
      lead_id: router?.query?.slug,
    },
    { skip: !router?.query?.slug },
  );
  const [updateLead, { isLoading: isLeadUpdating }] = useUpdateLeadMutation();
  const [deleteContactService, { isLoading: isDeletingContactService }] =
    useContactandServicePlanDeleteMutation();
  const [deleteDocument, { isLoading: isDeletingDocuments }] =
    useLeadDocumentDeleteMutation();
  const { data: domainAvailable, isLoading: isCheckingDomain } =
    useCheckLeadDomainQuery(
      { domain: formData?.domain?.domain },
      {
        skip:
          isPopupVisible !== "add-details-popup" ||
          !formData?.domain?.domain?.trim(),
      },
    );

  const leadData = getLeadDeatils?.data?.lead || EMPTY_LEAD_DATA;
  const leadModuleKey = leadModuleKeyFromSource(leadData);
  const canSeeLead = leadData?.id
    ? canView("leads") || canView(leadModuleKey)
    : canView("leads") || canView("jd_leads") || canView("exhibition_leads");
  const canEditLead = canEdit("leads") || canEdit(leadModuleKey);
  const canDeleteLead = canDelete("leads") || canDelete(leadModuleKey);
  const canCreateQuotation = canAdd("quotations");
  const contacts = Array.isArray(leadData.contacts) ? leadData.contacts : [];
  const services = Array.isArray(leadData.services) ? leadData.services : [];
  const responseData = getLeadDeatils?.data || {};
  const recentActivities =
    [
      leadData.recent_activities,
      responseData.recent_activities,
      getLeadDeatils?.recent_activities,
    ].find((items) => Array.isArray(items)) || [];

  const currentServices = services.filter(
    (service) =>
      service.is_info === true ||
      service.is_info === 1 ||
      service.is_info === "1",
  );
  const ourServices = services.filter(
    (service) =>
      service.is_info !== true &&
      service.is_info !== 1 &&
      service.is_info !== "1",
  );
  const leadId = leadData.id || router?.query?.slug;

  const handleFormChange = (
    e,
    section,
    index = null,
    stateField = e.target.name,
  ) => {
    const value =
      e.target.type === "number"
        ? e.target.value === ""
          ? null
          : Number(e.target.value)
        : e.target.value;
    const serviceSections = ["current_service_info", "our_service_plan_detail"];
    const plans = Object.values(getLeadDeatils?.data?.options?.plans || {}).flat();
    const findPlan = (planId) =>
      plans.find((plan) => String(plan.id) === String(planId));
    const selectedPlan =
      stateField === "plan_id" ? findPlan(value) : null;

    setFormData((prev) => {
      if (section === "our_service_plan_detail" && stateField === "provider_id") {
        return {
          ...prev,
          our_service_plan_detail: prev.our_service_plan_detail.map((item) => ({
            ...item,
            provider_id: value,
            plan_id: "",
            sku: "",
            rate: "",
          })),
        };
      }

      // Handle array sections
      if (Array.isArray(prev[section])) {
        return {
          ...prev,
          [section]: prev[section].map((item, i) => {
            if (i !== index) return item;

            const shouldRecalculateRate =
              section === "our_service_plan_detail" &&
              (stateField === "plan_id" || stateField === "quantity");
            const planForRate =
              stateField === "plan_id" ? selectedPlan : findPlan(item.plan_id);
            const quantity =
              stateField === "quantity" ? value : (item.quantity ?? 1);
            const unitRate = Number(
              planForRate?.rate ?? planForRate?.actual_price,
            );
            const calculatedRate =
              quantity == null ||
              quantity === "" ||
              !Number.isFinite(unitRate)
                ? ""
                : unitRate * Number(quantity);

            return {
              ...item,
              [stateField]: value,
              ...(serviceSections.includes(section) &&
              stateField === "provider_id"
                ? { plan_id: "", sku: "", rate: "" }
                : {}),
              ...(serviceSections.includes(section) &&
              stateField === "plan_id"
                ? { sku: selectedPlan?.sku || selectedPlan?.slug || "" }
                : {}),
              ...(shouldRecalculateRate ? { rate: calculatedRate } : {}),
            };
          }),
        };
      }

      // Handle object sections
      return {
        ...prev,
        [section]: {
          ...prev[section],
          [stateField]: value,
        },
      };
    });
  };

  const rememberDocumentFile = (file) => {
    if (file instanceof File && file.name) {
      selectedDocumentFilesRef.current.set(file.name, file);
    }
  };

  const handleDocumentSelect = (files) => {
    const selectedFiles = Array.isArray(files)
      ? files
      : Array.from(files?.target?.files ?? []);
    if (selectedFiles.length === 0) return;

    selectedFiles.forEach(rememberDocumentFile);

    setFormData((prev) => ({
      ...prev,
      documents: [
        ...(prev.documents || []).filter((file) => file instanceof File),
        ...selectedFiles,
      ],
    }));
  };

  const handleDocumentRemove = (index) => {
    setFormData((prev) => {
      const removed = prev.documents?.[index];
      if (removed?.name) {
        selectedDocumentFilesRef.current.delete(removed.name);
      }

      return {
        ...prev,
        documents: prev.documents.filter((_, fileIndex) => fileIndex !== index),
      };
    });
  };

  const statusBg = (status) => {
    const renamedStatus = status?.toLowerCase();

    if (renamedStatus === "new" || renamedStatus === "won") {
      return "var(--success-text)";
    } else if (renamedStatus === "normal" || renamedStatus === "quote send") {
      return "var(--purple)";
    } else if (
      renamedStatus === "contacted" ||
      renamedStatus === "qualified" ||
      renamedStatus === "cold"
    ) {
      return "var(--primary)";
    } else if (
      renamedStatus === "coverted" ||
      renamedStatus === "warm" ||
      renamedStatus === "nurturing"
    ) {
      return "var(--orange)";
    } else if (
      renamedStatus === "closed" ||
      renamedStatus === "hot" ||
      renamedStatus === "lost"
    ) {
      return "var(--danger)";
    } else {
      return "gray";
    }
  };

  const openPopup = (popup, item = null) => {
    if (!canEditLead) return;

    let popupItem = item ? { ...item } : null;

    if (leadData.id) {
      const nextFormData = createLeadFormData(leadData);

      if (popup === "add-contact") {
        if (popupItem?.type === "contact") {
          popupItem = {
            ...popupItem,
            index: popupItem.index ?? nextFormData.additional_contact.length,
          };
        } else {
          popupItem = {
            type: "contact",
            index: nextFormData.additional_contact.length,
          };
          nextFormData.additional_contact.push({
            name: "",
            designation: "",
            email: "",
            mobile: "",
          });
        }
      } else if (popup === "add-current-service") {
        if (popupItem?.type === "current-service") {
          popupItem = {
            ...popupItem,
            index: popupItem.index ?? nextFormData.current_service_info.length,
          };
        } else {
          popupItem = {
            type: "current-service",
            index: nextFormData.current_service_info.length,
          };
          nextFormData.current_service_info.push({
            domain: "",
            provider_id: "",
            plan_id: "",
            quantity: 1,
            rate: "",
            renewal_date: "",
          });
        }
      } else if (popup === "add-our-service") {
        if (popupItem?.type === "our-service") {
          popupItem = {
            ...popupItem,
            index:
              popupItem.index ?? nextFormData.our_service_plan_detail.length,
          };
        } else {
          popupItem = {
            type: "our-service",
            index: nextFormData.our_service_plan_detail.length,
          };
          const selectedProviderId =
            nextFormData.our_service_plan_detail.find(
              (service) =>
                service.provider_id !== null &&
                service.provider_id !== undefined &&
                service.provider_id !== "",
            )?.provider_id ?? null;
          nextFormData.our_service_plan_detail.push({
            provider_id: selectedProviderId,
            plan_id: null,
            quote_period: "Yearly",
            sku: "",
            quantity: 1,
            rate: "",
          });
        }
      }

      setFormData(nextFormData);
    }
    setEditingItem(popupItem);
    dispatch(setIsPopupVisible(popup));
  };

  const closePopup = () => {
    setEditingItem(null);
    dispatch(setIsPopupVisible(""));
  };

  const collectDocumentFiles = async () => {
    const serverDocs = Array.isArray(leadData.document)
      ? leadData.document
      : leadData.document
        ? [leadData.document]
        : [];
    const files = [];
    const usedNames = new Set();

    const addFile = (file) => {
      if (!(file instanceof File) || !file.name || usedNames.has(file.name)) {
        return;
      }

      usedNames.add(file.name);
      files.push(file);
    };

    (formData.documents || []).forEach(addFile);

    for (const doc of serverDocs) {
      const name = fileNameFromDocument(doc);
      const cached = selectedDocumentFilesRef.current.get(name);

      if (cached) {
        addFile(cached);
        continue;
      }

      if (usedNames.has(name)) continue;

      addFile(await fetchStoredDocument(doc));
    }

    selectedDocumentFilesRef.current.forEach(addFile);

    return files;
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!canEditLead) return;
    try {
      const formBody = new FormData();
      formBody.append(
        "customer_detail",
        JSON.stringify(formData.customer_detail),
      );

      formBody.append(
        "address_information",
        JSON.stringify(formData.address_information),
      );

      formBody.append("domain", JSON.stringify(formData.domain));

      formBody.append(
        "current_service_info",
        JSON.stringify(formData.current_service_info),
      );

      formBody.append(
        "our_service_plan_detail",
        JSON.stringify(formData.our_service_plan_detail),
      );

      formBody.append(
        "additional_contact",
        JSON.stringify(formData.additional_contact),
      );

      formBody.append(
        "lead_specification",
        JSON.stringify(formData.lead_specification),
      );

      formBody.append(
        "follow_up_detail",
        JSON.stringify(formData.follow_up_detail),
      );

      const documentFiles = await collectDocumentFiles();

      documentFiles.forEach((file) => {
        formBody.append("documents[]", file, file.name);
      });

      const res = await updateLead({
        lead_id: router?.query?.slug,
        body: formBody,
      });
      console.log(res);
      if (res?.error) {
        const validationErrors = res.error?.data?.errors;
        const firstError = validationErrors
          ? Object.values(validationErrors).flat()[0]
          : null;

        showToast(
          firstError ||
            res.error?.data?.message ||
            "Could not save the lead documents",
          "error",
        );
        return;
      }
      if (res?.data?.success) {
        showToast(res?.data?.message, "success");
        dispatch(setIsPopupVisible(""));
      }
    } catch (error) {
      console.log(error);
      const validationErrors = error?.data?.errors;
      const firstError = validationErrors
        ? Object.values(validationErrors).flat()[0]
        : null;
      showToast(
        firstError ||
          error?.data?.message ||
          error?.message ||
          "Could not save the lead documents",
        "error",
      );
    }
  };

  const handleDeleteContactService = async (lead_id, id, type) => {
    if (!canDeleteLead) return;

    try {
      const res = await deleteContactService({
        body: {},
        lead_id,
        id,
        type,
      });
      console.log(res);
      if (res?.data?.success) {
        showToast(res?.data?.message, "success");
        dispatch(setIsPopupVisible(""));
      }
    } catch (error) {
      console.log(error, "error in handleDeleteContactService");
    }
  };
  const handleDeleteDocument = async (lead_id, idx) => {
    if (!canDeleteLead) return;

    try {
      const res = await deleteDocument({
        body: {
          index: idx,
        },
        lead_id,
      });
      console.log(res);
      if (res?.data?.success) {
        const removedName = fileNameFromDocument(leadData.document?.[idx]);
        if (removedName) {
          selectedDocumentFilesRef.current.delete(removedName);
        }
        showToast(res?.data?.message, "success");
        dispatch(setIsPopupVisible(""));
      }
    } catch (error) {
      console.log(error, "error in handleDeleteDocument");
    }
  };

  useEffect(() => {
    if (!leadData?.id) return;

    setFormData(createLeadFormData(leadData));
  }, [leadData]);

  if (!canSeeLead) return null;

  return (
    <>
      <div className="page-header">
        <div>
          <div className="breadcrumb welcome-text">
            <p>
              <a href="">Dashboard</a>
              <span>/</span>
              <a href="">Leads</a>
              <span>/</span>
            </p>
          </div>

          <h2>Lead Detail</h2>
        </div>

        <div className="back">
          <a onClick={() => router.back()} className="back-btn">
            <GoArrowLeft />
            <span>Back</span>
          </a>
        </div>
      </div>

      <div className="customer-dashboard">
        <div className={styles.orderDashboardGrid}>
          {/* =================================================
              LEFT CONTENT
          ================================================== */}

          <main className={styles.customerContent}>
            {/* =========================
                LEAD INFORMATION
            ========================== */}

            <section className="common-table-section">
              <div className={`${styles.commonTableCard} p-16`}>
                <div className={styles.leadTopMeta}>
                  <span>
                    Status :
                    <span
                      className={`${styles?.leadStatus} `}
                      style={{
                        background: statusBg(leadData?.lead_status),
                      }}
                    >
                      {displayValue(leadData?.lead_status)}
                    </span>
                  </span>

                  <span>
                    Category :
                    <span
                      className={styles?.leadStatus}
                      style={{
                        background: statusBg(leadData?.lead_category),
                      }}
                    >
                      {displayValue(leadData?.lead_category)}
                    </span>
                  </span>

                  <span>
                    Created On :<span>{formatDate(leadData?.created_at)}</span>
                  </span>
                </div>

                <div className={styles.leadCompanyHeader}>
                  <h3>{displayValue(leadData?.company_name)}</h3>

                  {canEditLead && (
                    <button
                      type="button"
                      className={styles.editLeadBtn}
                      onClick={() => openPopup("add-details-popup")}
                    >
                      <FaPencil />
                      Add / Edit Details
                    </button>
                  )}
                </div>

                <div className={styles.leadInfoGrid}>
                  <div className={styles.infoItem}>
                    <label>Full Name</label>
                    <p>{displayValue(leadData?.name)}</p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>Designation</label>
                    <p>{displayValue(leadData?.designation)}</p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>Contact No.</label>
                    <p>
                      {leadData?.mobile
                        ? `+${leadData?.mobile_code || ""} ${leadData.mobile}`
                        : "-"}
                    </p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>Email</label>
                    <p>{displayValue(leadData?.email)}</p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>Industry</label>
                    <p>{displayValue(leadData?.industry)}</p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>Number of Employee</label>
                    <p>{displayValue(leadData?.no_of_employees)}</p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>GSTIN</label>
                    <p>{displayValue(leadData?.gstin)}</p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>Address</label>
                    <p>
                      {[
                        leadData?.mailing_address,
                        leadData?.city,
                        leadData?.state,
                        leadData?.pincode,
                        leadData?.country,
                      ]
                        .filter(Boolean)
                        .join(", ") || "-"}
                    </p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>Domain</label>
                    <p>{displayValue(leadData?.domain?.domain)}</p>
                  </div>

                  <div className={styles.infoItem}>
                    <label>Business Type</label>
                    <p>{displayValue(leadData?.business_type)}</p>
                  </div>
                </div>
              </div>
            </section>

            {/* =========================
                CONTACT INFORMATION
            ========================== */}

            <section className="common-table-section">
              <div className={`${styles.commonTableCard} p-16`}>
                <div className={styles.cardHeader}>
                  <h3>CONTACT INFORMATION</h3>

                  {canEditLead && (
                    <a
                      onClick={() => openPopup("add-contact")}
                      className={styles.addCreditBtn}
                    >
                      <GoPlus />
                      Add Contact
                    </a>
                  )}
                </div>

                <div className={styles.contactInformationSection}>
                  {contacts?.length ? (
                    contacts?.map((contact, index) => (
                      <div
                        className={styles.leadContactCard}
                        key={contact?.id ?? `${contact?.name}-${index}`}
                      >
                        {(canDeleteLead || canEditLead) && (
                          <div
                            className={`${styles.serviceActions} ${styles.actionAbsolute}`}
                          >
                            {canDeleteLead && (
                              <button
                                type="button"
                                title="Delete contact"
                                aria-label={`Delete contact ${contact?.name || ""}`}
                                onClick={() => {
                                  dispatch(setIsPopupVisible("deletePopup"));
                                  setDeleteInfo((prev) => ({
                                    ...prev,
                                    id: contact?.id,
                                    lead_id: contact?.lead_id,
                                    type: "contacts",
                                  }));
                                }}
                              >
                                <FiTrash2 />
                              </button>
                            )}
                            {canEditLead && (
                              <button
                                type="button"
                                title="Edit contact"
                                aria-label={`Edit contact ${contact?.name || ""}`}
                                onClick={() =>
                                  openPopup("add-contact", {
                                    type: "contact",
                                    data: contact,
                                    index,
                                  })
                                }
                              >
                                <FaPencil />
                              </button>
                            )}
                          </div>
                        )}

                        <div className={styles.contactInfoGrid}>
                          <div>
                            <label>Full Name</label>
                            <p>{displayValue(contact.name)}</p>
                          </div>

                          <div>
                            <label>Designation</label>
                            <p>{displayValue(contact.designation)}</p>
                          </div>

                          <div>
                            <label>Email</label>
                            <p>{displayValue(contact.email)}</p>
                          </div>

                          <div>
                            <label>Contact No.</label>
                            <p>{displayValue(contact.mobile)}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p>No contacts added.</p>
                  )}
                </div>
              </div>
            </section>

            {/* current service */}
            {leadData?.business_type === "existing" && (
              <section className="common-table-section lead-show-full">
                <div className="common-table-card p-16">
                  <div className={styles.cardHeader}>
                    <h3>CURRENT SERVICE (INFO)</h3>
                    {canEditLead && (
                      <a
                        onClick={() => openPopup("add-current-service")}
                        className={styles.addCreditBtn}
                        id="openAddInfoService"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          width="24"
                          height="24"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          data-lucide="plus"
                          aria-hidden="true"
                          className="lucide lucide-plus"
                        >
                          <path d="M5 12h14"></path>
                          <path d="M12 5v14"></path>
                        </svg>
                        Add Current Service
                      </a>
                    )}
                  </div>
                  {currentServices?.length ? (
                    currentServices?.map((service, index) => (
                      <div
                        className={`${styles.serviceRequiredCard} ${styles.serviceRequiredCard2}`}
                        key={service?.id}
                      >
                        {(canDeleteLead || canEditLead) && (
                          <div
                            className={`${styles.serviceActions} ${styles.actionAbsolute}`}
                          >
                            {canDeleteLead && (
                              <button
                                type="button"
                                title="Delete current service"
                                aria-label="Delete current service"
                                onClick={() => {
                                  dispatch(setIsPopupVisible("deletePopup"));
                                  setDeleteInfo((prev) => ({
                                    ...prev,
                                    id: service?.id,
                                    lead_id: service?.lead_id,
                                    type: "services",
                                  }));
                                }}
                              >
                                <FiTrash2 />
                              </button>
                            )}
                            {canEditLead && (
                              <button
                                type="button"
                                title="Edit current service"
                                aria-label="Edit current service"
                                onClick={() =>
                                  openPopup("add-current-service", {
                                    type: "current-service",
                                    data: service,
                                    index,
                                  })
                                }
                              >
                                <FaPencil />
                              </button>
                            )}
                          </div>
                        )}
                        <div className={styles.serviceItem}>
                          <label>Domain</label>
                          <p>{displayValue(service.domain)}</p>
                        </div>
                        <div className={styles.serviceItem}>
                          <label>Service</label>
                          <p>
                            {displayValue(
                              service.provider?.name ||
                                service.provider_name ||
                                service.provider_id,
                            )}
                          </p>
                        </div>
                        <div className={styles.serviceItem}>
                          <label>Plan Name</label>
                          <p>
                            {displayValue(
                              service.plan?.name ||
                                service.plan_name ||
                                service.plan_id,
                            )}
                          </p>
                        </div>
                        <div className={styles.serviceItem}>
                          <label>Current Price</label>
                          <p>
                            {service.rate === null || service.rate === undefined
                              ? "-"
                              : `₹ ${service.rate}`}
                          </p>
                        </div>
                        <div className={styles.serviceItem}>
                          <label>Renewal Date</label>
                          <p>{formatDate(service.renewal_date)}</p>
                        </div>
                        <div className={styles.serviceItem}>
                          <label>No of Users</label>
                          <p>{displayValue(service.quantity)}</p>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p>No current service information.</p>
                  )}
                </div>
              </section>
            )}

            <section className="common-table-section">
              <div className={`${styles.commonTableCard} p-16`}>
                <div className={styles.cardHeader}>
                  <h3>OUR SERVICE</h3>

                  {canEditLead && (
                    <a
                      onClick={() => openPopup("add-our-service")}
                      className={styles.addCreditBtn}
                    >
                      <GoPlus />
                      Add Service
                    </a>
                  )}
                </div>

                {ourServices?.length ? (
                  ourServices?.map((service, index) => (
                    <div
                      className={styles.serviceRequiredCard}
                      key={service?.id}
                    >
                      {(canDeleteLead || canEditLead) && (
                        <div
                          className={`${styles.serviceActions} ${styles.actionAbsolute}`}
                        >
                          {canDeleteLead && (
                            <button
                              type="button"
                              title="Delete service"
                              aria-label="Delete service"
                              onClick={() => {
                                dispatch(setIsPopupVisible("deletePopup"));
                                setDeleteInfo((prev) => ({
                                  ...prev,
                                  id: service?.id,
                                  lead_id: service?.lead_id,
                                  type: "services",
                                }));
                              }}
                            >
                              <FiTrash2 />
                            </button>
                          )}
                          {canEditLead && (
                            <button
                              type="button"
                              title="Edit service"
                              aria-label="Edit service"
                              onClick={() =>
                                openPopup("add-our-service", {
                                  type: "our-service",
                                  data: service,
                                  index,
                                })
                              }
                            >
                              <FaPencil />
                            </button>
                          )}
                        </div>
                      )}
                      <div className={styles.serviceItem}>
                        <label>Service</label>
                        <p>{displayValue(service.provider?.name)}</p>
                      </div>

                      <div className={styles.serviceItem}>
                        <label>Plan Name</label>
                        <p>{displayValue(service.plan?.name)}</p>
                      </div>

                      <div className={styles.serviceItem}>
                        <label>Quot Period</label>
                        <p>
                          {displayValue(
                            service.quote_period || service.plan?.billing_cycle,
                          )}
                        </p>
                      </div>

                      <div className={styles.serviceItem}>
                        <label>SKU</label>
                        <p>{service.sku}</p>
                      </div>

                      <div className={styles.serviceItem}>
                        <label>Rate</label>
                        <p>
                          {service.rate === null || service.rate === undefined
                            ? "-"
                            : `₹ ${service.rate}`}
                        </p>
                      </div>

                      <div className={styles.serviceItem}>
                        <label>No of Users</label>
                        <p>{displayValue(service.quantity)}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p>No services added.</p>
                )}

                {canCreateQuotation && (
                  <div className={styles.submitWrap}>
                    <Link
                      href={{
                        pathname: "/quotations/add-quotation",
                        query: leadId ? { lead_id: leadId } : undefined,
                      }}
                      className={styles.submitBtn}
                    >
                      Create Quotation
                    </Link>
                  </div>
                )}
              </div>
            </section>

            {/* =========================
                DOCUMENTS
            ========================== */}

            <section className="common-table-section" id="documentsCard">
              <div className={`${styles.commonTableCard} p-16`}>
                <div className={styles.cardHeader}>
                  <h3>DOCUMENTS</h3>

                  {canEditLead && (
                    <a
                      onClick={() => openPopup("add-document")}
                      className={styles.addCreditBtn}
                    >
                      <GoPlus />
                      Add Document
                    </a>
                  )}
                </div>

                <div className={styles.downloadList}>
                  {/* HEADER */}

                  <div className={styles.downloadHeader}>
                    <div>File Name</div>
                  </div>

                  {/* DOCUMENTS */}

                  {leadData.documents?.length > 0 ? (
                    leadData?.documents?.map((item, idx) => {
                      return (
                        <div className={styles.downloadRow}>
                          <ImAttachment />
                          <Link
                            className={styles.downloadFile}
                            href={item?.url}
                            target="_blank"
                          >
                            {displayValue(item?.name)}
                          </Link>
                          {canDeleteLead && (
                            <button
                              onClick={() => {
                                dispatch(setIsPopupVisible("deleteDocument"));
                                setDeleteInfo((prev) => ({
                                  ...prev,
                                  idx: idx,
                                }));
                              }}
                              className="cursor-pointer"
                            >
                              <BiTrash color="red" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p>No documents added.</p>
                  )}
                </div>
              </div>
            </section>
          </main>

          <aside className={styles.customerInfo}>
            <section className="common-table-section">
              <div className={`${styles.commonTableCard} p-16`}>
                <div className={styles.cardHeader}>
                  <h3>SCHEDULE FOLLOW UP</h3>
                </div>

                <div className="followup-form" key={leadData.id || "loading"}>
                  {/* Lead Category */}

                  <div className="form-group">
                    <label>
                      Lead Category <span>*</span>
                    </label>

                    <div className="">
                      <select
                        defaultValue={
                          leadData.lead_category || leadData.lead_priority || ""
                        }
                        onChange={(e) =>
                          handleFormChange(e, "lead_specification")
                        }
                        name="lead_priority"
                        disabled={!canEditLead}
                      >
                        <option value="">Select Category</option>
                        {getLeadDeatils?.data?.options?.lead_priority?.map(
                          (item, idx) => {
                            return <option value={item}>{item}</option>;
                          },
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Lead Source */}

                  <div className="form-group">
                    <label>
                      Lead Source <span>*</span>
                    </label>

                    <div className="">
                      <select
                        // value={formData.lead_specification.lead_source}
                        defaultValue={leadData.lead_source || ""}
                        onChange={(e) =>
                          handleFormChange(e, "lead_specification")
                        }
                        name="lead_source"
                        disabled={!canEditLead}
                      >
                        <option value="">Select Source</option>
                        {getLeadDeatils?.data?.options?.lead_source?.map(
                          (item, idx) => {
                            return <option value={item}>{item}</option>;
                          },
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Lead Status */}

                  <div className="form-group">
                    <label>
                      Lead Status <span>*</span>
                    </label>

                    <div className="">
                      <select
                        name="lead_status"
                        onChange={(e) =>
                          handleFormChange(e, "lead_specification")
                        }
                        defaultValue={leadData.lead_status || ""}
                        disabled={!canEditLead}
                      >
                        <option value="">Select Status</option>
                        {getLeadDeatils?.data?.options?.lead_status?.map(
                          (item, idx) => {
                            return <option value={item}>{item}</option>;
                          },
                        )}
                      </select>
                    </div>
                  </div>

                  {/* Assigned To */}

                  <div className="form-group">
                    <label>
                      Assigned To <span>*</span>
                    </label>
                    <select
                      name="assigned_to"
                      defaultValue={leadData.assigned_to}
                      onChange={(e) =>
                        handleFormChange(e, "lead_specification")
                      }
                      disabled={!canEditLead}
                    >
                      <option value="">Select Employee</option>
                      {getLeadDeatils?.data?.options?.assignees?.map(
                        (item, idx) => {
                          return <option value={item}>{item}</option>;
                        },
                      )}
                    </select>
                  </div>

                  {/* follow up type and meeting link */}
                  <div className="form-group">
                    <label htmlFor="follow_up_type">Follow Up Type</label>
                    <select
                      id="follow_up_type"
                      name="follow_up_type"
                      value={formData.follow_up_detail.follow_up_type || ""}
                      onChange={(e) => handleFormChange(e, "follow_up_detail")}
                    >
                      <option value="">Select Follow Up Type</option>
                      <option value="call">Call</option>
                      <option value="meeting">Meeting</option>
                    </select>
                  </div>

                  {formData.follow_up_detail.follow_up_type === "meeting" && (
                    <div className="form-group">
                      <label htmlFor="meeting_link">Meeting Link</label>
                      <input
                        id="meeting_link"
                        type="text"
                        name="meeting_link"
                        placeholder="Enter meeting link"
                        value={formData.follow_up_detail.meeting_link || ""}
                        onChange={(e) =>
                          handleFormChange(e, "follow_up_detail")
                        }
                      />
                    </div>
                  )}

                  {/* Set Time */}

                  <div className="form-group">
                    <label>
                      Follow Up Time <span>*</span>
                    </label>

                    <div className="time-input">
                      <input
                        type="datetime-local"
                        defaultValue={formatDateTimeInput(
                          leadData.follow_up_date,
                        )}
                        name="follow_up_date"
                        value={
                          formData?.follow_up_detail?.follow_up_date ||
                          leadData?.follow_up_date
                        }
                        onChange={(e) =>
                          handleFormChange(e, "follow_up_detail")
                        }
                        placeholder="dd/mm/yy - hh:mm"
                        disabled={!canEditLead}
                      />
                    </div>
                  </div>

                  {/* Note */}

                  <div className="form-group">
                    <label>
                      Note <span>*</span>
                    </label>

                    <textarea
                      defaultValue={leadData.follow_up_note || ""}
                      name="follow_up_note"
                      value={
                        formData?.follow_up_detail?.follow_up_note ||
                        leadData?.follow_up_note
                      }
                      onChange={(e) => handleFormChange(e, "follow_up_detail")}
                      disabled={!canEditLead}
                    />
                  </div>

                  {canEditLead && (
                    <div className={styles.submitWrap}>
                      <button
                        type="button"
                        className={styles.submitBtn}
                        onClick={handleUpdate}
                      >
                        Save
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* =========================
                ACTIVITY
            ========================== */}

            <div className={styles.activityColumn} style={{ width: "100%" }}>
              <div className={styles.commonTableHeader}>
                <h3>Recent Activities</h3>
                {/* {recentActivities.length > 0 && (
                  <span className={styles.viewAll}>View All</span>
                )} */}
              </div>

              <div className={styles.activityCard}>
                {recentActivities.length > 0 ? (
                  recentActivities.map((activity, index) => {
                    const tone = String(
                      activity?.tone || activity?.icon_meta?.tone || "",
                    ).toLowerCase();
                    const toneClass =
                      tone === "blue"
                        ? styles.blue
                        : tone === "purple"
                          ? styles.purple
                          : styles.teal;
                    const detail = getActivityDetail(activity);
                    const title = activityTitle(activity);
                    const time = getActivityTime(activity);

                    return (
                      <div
                        className={styles.activityItem}
                        key={`${activity?.type || "activity"}-${activity?.at || activity?.created_at || index}`}
                      >
                        <div className={`${styles.activityIcon} ${toneClass}`}>
                          <ActivityIcon
                            icon={activity?.icon || activity?.icon_meta?.name}
                            type={activity?.type}
                          />
                        </div>
                        <div className={styles.activityContent}>
                          <p>
                            {title}
                            {detail && <span>{detail}</span>}
                          </p>
                          {time && <small>{time}</small>}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className={styles.activityContent}>
                    <p>No recent activities</p>
                  </div>
                )}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {isPopupVisible === "add-details-popup" && (
        <CustomPopup onClose={closePopup}>
          <EditDetailForm
            leadData={leadData}
            formData={formData}
            setFormData={setFormData}
            handleFormChange={handleFormChange}
            apiDropdownData={getLeadDeatils}
            handleUpdate={handleUpdate}
            domainAvailable={domainAvailable}
            isCheckingDomain={isCheckingDomain}
          />
        </CustomPopup>
      )}
      {isPopupVisible === "add-contact" && (
        <CustomPopup onClose={closePopup}>
          <AddContactForm
            leadId={leadId}
            initialData={
              editingItem?.type === "contact" ? editingItem.data : null
            }
            formData={formData}
            handleFormChange={handleFormChange}
            formIndex={editingItem?.index}
            formSection="additional_contact"
            handleUpdate={handleUpdate}
            apiDropdownData={getLeadDeatils}
          />
        </CustomPopup>
      )}
      {isPopupVisible === "add-current-service" && (
        <CustomPopup onClose={closePopup}>
          <AddCurrentServiceForm
            leadId={leadId}
            apiDropdownData={getLeadDeatils}
            initialData={
              editingItem?.type === "current-service" ? editingItem.data : null
            }
            formData={formData}
            handleFormChange={handleFormChange}
            formIndex={editingItem?.index}
            formSection="current_service_info"
            handleUpdate={handleUpdate}
          />
        </CustomPopup>
      )}
      {isPopupVisible === "add-our-service" && (
        <CustomPopup onClose={closePopup}>
          <AddOurService
            leadId={leadId}
            apiDropdownData={getLeadDeatils}
            initialData={
              editingItem?.type === "our-service" ? editingItem.data : null
            }
            formData={formData}
            handleFormChange={handleFormChange}
            formIndex={editingItem?.index}
            formSection="our_service_plan_detail"
            handleUpdate={handleUpdate}
          />
        </CustomPopup>
      )}
      {isPopupVisible === "add-document" && (
        <CustomPopup onClose={closePopup}>
          <AddDocumentForm
            leadId={leadId}
            formData={formData}
            handleDocumentRemove={handleDocumentRemove}
            handleDocumentSelect={handleDocumentSelect}
            handleUpdate={handleUpdate}
          />
        </CustomPopup>
      )}
      {isPopupVisible === "deletePopup" && (
        <CustomPopup onClose={closePopup} maxWidth="500px">
          <div className={styles.deletePopup}>
            <div className={styles.deleteContent}>
              <h3>Delete Confirmation</h3>

              <p>
                Are you sure you want to delete this{" "}
                {deleteInfo?.type === "contacts" ? "contact" : "service plan"}?
              </p>

              <p className={styles.deleteWarning}>
                This action cannot be undone.
              </p>
            </div>

            <div className={styles.deleteActions}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={closePopup}
              >
                Cancel
              </button>

              <button
                type="button"
                className={styles.confirmDeleteBtn}
                onClick={() =>
                  handleDeleteContactService(
                    deleteInfo?.lead_id,
                    deleteInfo?.id,
                    deleteInfo?.type,
                  )
                }
              >
                Delete
              </button>
            </div>
          </div>
        </CustomPopup>
      )}
      {isPopupVisible === "deleteDocument" && (
        <CustomPopup onClose={closePopup} maxWidth="500px">
          <div className={styles.deletePopup}>
            <div className={styles.deleteContent}>
              <h3>Delete Confirmation</h3>

              <p>
                Are you sure you want to delete this{" "}
                {deleteInfo?.type === "contacts" ? "contact" : "service plan"}?
              </p>

              <p className={styles.deleteWarning}>
                This action cannot be undone.
              </p>
            </div>

            <div className={styles.deleteActions}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={closePopup}
              >
                Cancel
              </button>

              <button
                type="button"
                className={styles.confirmDeleteBtn}
                onClick={() =>
                  handleDeleteDocument(router?.query?.slug, deleteInfo?.idx)
                }
              >
                Delete
              </button>
            </div>
          </div>
        </CustomPopup>
      )}
    </>
  );
}
