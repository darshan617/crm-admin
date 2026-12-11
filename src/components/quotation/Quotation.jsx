"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { AiOutlineFileAdd } from "react-icons/ai";
import {
  LuSearch,
  LuRotateCcw,
  LuChevronRight,
  LuEye,
  LuHistory,
  LuPencil,
  LuDownload,
  LuMail,
  LuCornerUpRight,
} from "react-icons/lu";
import styles from "@/components/quotation/Quotation.module.css";
import Pagination from "@/common-components/pagination/Pagination";
import {
  useDownloadInvoiceQuery,
  useGetAllQuotationsQuery,
  useLazyDownloadInvoiceQuery,
  useLazyDownloadQuotationQuery,
} from "@/redux/apis/quotationApi";
import { SIDEBAR_SERVICES_CONSTANTS } from "@/constants/serviceConstant";
import SendQuotationPopup from "./send-quotation-popupo/SendQuotationPopup";
import DiscountRequestPopup from "./discount-request-popup/DiscountRequestPopup";
import { useToast } from "@/custom-hooks/toast/ToastProvider";
import usePermissions from "@/custom-hooks/permissions/usePermissions";

const TABS = [
  { key: "all", label: "All" },
  { key: "discount", label: "Discount Status" },
  { key: "customer", label: "Customer Status" },
];

const DISCOUNT_TABS = [
  ["pending", "Pending Requests"],
  ["approved", "Approved Requests"],
  ["all", "All Requests"],
];

const DEFAULT_PER_PAGE = 10;

const toFilterOptions = (items) =>
  (Array.isArray(items) ? items : [])
    .map((item) => {
      if (item == null) return null;

      if (typeof item === "string" || typeof item === "number") {
        const value = String(item);
        return value ? { value, label: value } : null;
      }

      const value = item.value ?? item.id ?? "";
      const label = item.label ?? item.name ?? value;

      if (value === "" || value == null || label == null || label === "") {
        return null;
      }

      return { value: String(value), label: String(label) };
    })
    .filter(Boolean);

const formatStatusLabel = (value) =>
  String(value || "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const getStatus = (quotation, fallback = "-") => {
  const label = quotation?.quotation_status_label;

  if (typeof label === "string" && label.trim()) return label.trim();

  const status = quotation?.quotation_status ?? quotation?.status;

  if (typeof status === "string" && status.trim()) {
    return formatStatusLabel(status);
  }

  return status?.label || status?.name || fallback;
};

const getStatusClass = (status) =>
  String(status || "")
    .toLowerCase()
    .replace(/[\s_]+/g, "-");

const isApproved = (quotation) =>
  String(
    quotation?.quotation_status_label ||
      quotation?.quotation_status ||
      quotation?.status ||
      "",
  )
    .toLowerCase()
    .trim() === "approved";

const getCompany = (quotation) => quotation.company_name || "-";
const getContact = (quotation) => {
  const name =
    quotation.contact_name || quotation.name || quotation.email || "";
  if (!name) return "-";

  const salutation = quotation.salutation?.trim();
  const designation =
    quotation.designation?.trim() || quotation.lead?.designation?.trim() || "";

  const withSalutation = salutation ? `${salutation} ${name}` : name;
  return designation ? `${withSalutation} - ${designation}` : withSalutation;
};
const getAssignee = (quotation) =>
  quotation.assigned_to?.name ||
  quotation.assigned_to ||
  quotation.assignee?.name ||
  quotation.assignee ||
  "Unassigned";
const getFollowUp = (quotation) =>
  quotation.follow_up_date || quotation.shared_at || quotation.created_at || "";
const getAmount = (quotation) =>
  quotation.total_amount ?? quotation.grand_total ?? quotation.amount ?? "";
const listTotal = (response) => {
  const rows = Array.isArray(response?.data?.quotations)
    ? response.data.quotations
    : Array.isArray(response?.data)
      ? response.data
      : [];

  return response?.data?.pagination?.total ?? rows.length;
};

const Quotation = () => {
  const router = useRouter();
  const popupRef = useRef(null);
  const { canView, canAdd, canEdit, loginAs } = usePermissions();
  const canSeeQuotations = canView("quotations");
  const canCreateQuotation =
    canAdd("quotations") || canAdd("create_quotations");
  const canEditQuotation = canEdit("quotations");
  const canSeeDiscount = canView("discount_status");
  const isAdminUser = loginAs === "Admin" || loginAs === "super_admin";

  const canRequestDiscount = canAdd("discount_status") && !isAdminUser;
  const visibleTabs = TABS.filter(
    (tab) => tab.key !== "discount" || canSeeDiscount,
  );

  const activeTab = router.isReady
    ? visibleTabs.some((tab) => tab.key === router.query.filter)
      ? router.query.filter
      : "all"
    : "all";

  const page = router.isReady
    ? Math.max(1, Number(router.query.page_no) || 1)
    : 1;

  const itemsPerPage = router.isReady
    ? Math.max(1, Number(router.query.items_per_page) || DEFAULT_PER_PAGE)
    : DEFAULT_PER_PAGE;

  const [view, setView] = useState({
    filterOpen: false,
    search: "",
    discountFilter: "pending",
    statusFilter: { all: "", customer: "" },
    dateType: "",
    from: "",
    to: "",
    activeQuotationId: null,
    sendQuotationId: null,
    sendMode: "quotation",
    discountQuotationId: null,
  });
  const [menuPos, setMenuPos] = useState(null);
  const { showToast } = useToast();

  const updateView = (updates) =>
    setView((current) => ({ ...current, ...updates }));

  const updateURL = (updates) => {
    const query = { ...router.query };
    delete query.type;

    Object.entries(updates).forEach(([key, value]) => {
      if (value === null || value === undefined || value === "") {
        delete query[key];
      } else {
        query[key] = String(value);
      }
    });

    router.push({ pathname: router.pathname, query }, undefined, {
      shallow: true,
      scroll: false,
    });
  };

  const resetPage = () => {
    if (page === 1) return;
    updateURL({
      filter: activeTab,
      page_no: 1,
      items_per_page: itemsPerPage,
    });
  };

  useEffect(() => {
    if (!router.isReady) return;

    const { filter, page_no, items_per_page, type } = router.query;
    const validFilter = visibleTabs.some((tab) => tab.key === filter);

    if (
      validFilter &&
      page_no !== undefined &&
      items_per_page !== undefined &&
      type === undefined
    ) {
      return;
    }

    const query = { ...router.query };
    delete query.type;

    router.replace(
      {
        pathname: router.pathname,
        query: {
          ...query,
          filter: validFilter ? filter : activeTab,
          page_no: page_no ?? page,
          items_per_page: items_per_page ?? itemsPerPage,
        },
      },
      undefined,
      { shallow: true, scroll: false },
    );
  }, [
    router.isReady,
    router.query,
    router.pathname,
    activeTab,
    page,
    itemsPerPage,
    canSeeDiscount,
  ]);

  const [downloadQuotation, { isFetching: isDownloading }] =
    useLazyDownloadQuotationQuery();

  const [downloadQInvoice] = useLazyDownloadInvoiceQuery();
  const handleDownload = async (quotationId) => {
    try {
      const res = await downloadQuotation({
        quotation_id: quotationId,
      }).unwrap();

      const { quotation_url } = res?.data || {};

      if (!quotation_url) {
        showToast("Download link not found", "error");
        return;
      }

      window.open(quotation_url, "_blank", "noopener,noreferrer");
      showToast(res?.message || "Quotation downloaded successfully", "success");
    } catch (error) {
      showToast(
        error?.data?.message ||
          error?.message ||
          "Failed to download quotation",
        "error",
      );
    }
  };

  const handleInvoiceDownload = async (quotationId) => {
    try {
      const res = await downloadQInvoice({
        quotation_id: quotationId,
      }).unwrap();

      const { invoice_url, quotation_url } = res?.data || {};
      const fileUrl = invoice_url || quotation_url;

      if (!fileUrl) {
        showToast("Download link not found", "error");
        return;
      }

      window.open(fileUrl, "_blank", "noopener,noreferrer");
      showToast(res?.message || "Invoice downloaded successfully", "success");
    } catch (error) {
      showToast(
        error?.data?.message || error?.message || "Failed to download invoice",
        "error",
      );
    }
  };

  const status =
    activeTab === "discount"
      ? view.discountFilter === "all"
        ? ""
        : view.discountFilter
      : view.statusFilter[activeTab] || "";

  const {
    data: quotationResponse,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useGetAllQuotationsQuery(
    {
      search: view.search,
      tab: activeTab,
      status,
      date_type: view.dateType,
      from: view.from,
      to: view.to,
      page,
      page_no: page,
      items_per_page: itemsPerPage,
      item_per_page: itemsPerPage,
    },
    { skip: !canSeeQuotations || !router.isReady },
  );

  const discountCountArgs = {
    search: view.search,
    tab: "discount",
    date_type: view.dateType,
    from: view.from,
    to: view.to,
    page: 1,
  };
  const skipDiscountCounts = !canSeeQuotations || activeTab !== "discount";

  const { data: pendingCountResponse } = useGetAllQuotationsQuery(
    { ...discountCountArgs, status: "pending" },
    { skip: skipDiscountCounts },
  );
  const { data: approvedCountResponse } = useGetAllQuotationsQuery(
    { ...discountCountArgs, status: "approved" },
    { skip: skipDiscountCounts },
  );
  const { data: allCountResponse } = useGetAllQuotationsQuery(
    { ...discountCountArgs, status: "" },
    { skip: skipDiscountCounts },
  );
  const discountCounts = {
    pending: listTotal(pendingCountResponse),
    approved: listTotal(approvedCountResponse),
    all: listTotal(allCountResponse),
  };

  const responseFilters =
    quotationResponse?.data?.filters || quotationResponse?.filters;
  const [savedFilters, setSavedFilters] = useState({
    dateTypes: [],
    statusesByTab: {},
  });

  useEffect(() => {
    if (!responseFilters) return;

    const dateTypes = toFilterOptions(responseFilters.date_types);
    const statuses = toFilterOptions(responseFilters.statuses);

    setSavedFilters((current) => ({
      dateTypes: dateTypes.length ? dateTypes : current.dateTypes,
      statusesByTab: statuses.length
        ? { ...current.statusesByTab, [activeTab]: statuses }
        : current.statusesByTab,
    }));
  }, [responseFilters, activeTab]);

  const dateTypeOptions = savedFilters.dateTypes;
  const statusOptions = savedFilters.statusesByTab[activeTab] || [];

  const quotations = Array.isArray(quotationResponse?.data?.quotations)
    ? quotationResponse.data.quotations
    : Array.isArray(quotationResponse?.data)
      ? quotationResponse.data
      : [];
  const pagination = quotationResponse?.data?.pagination || {};
  const perPage =
    Number(
      pagination.item_per_page ||
        pagination.items_per_page ||
        pagination.per_page,
    ) || itemsPerPage;
  const total = Number(pagination.total ?? quotations.length) || 0;
  const currentPage =
    Number(pagination.page_no || pagination.current_page) || page;
  const lastPage =
    Number(pagination.last_page) || Math.max(1, Math.ceil(total / perPage));
  const rangeFrom = total
    ? Number(pagination.from ?? (currentPage - 1) * perPage + 1)
    : 0;
  const rangeTo = total
    ? Number(
        pagination.to ?? Math.min(rangeFrom + quotations.length - 1, total),
      )
    : 0;

  const customerTab = activeTab === "customer";
  const tableClass = customerTab ? "es-quo-table" : "crm-quo-table";
  const sendQuotation = quotations.find(
    (quotation) => quotation?.id === view.sendQuotationId,
  );
  const discountQuotation = quotations.find(
    (quotation) => quotation?.id === view.discountQuotationId,
  );

  const selectTab = (tab) => {
    if (activeTab === tab) return;
    updateView({ filterOpen: false });
    updateURL({
      filter: tab,
      page_no: 1,
      items_per_page: itemsPerPage,
    });
  };

  const resetFilters = () => {
    updateView({
      search: "",
      discountFilter: "pending",
      statusFilter: { all: "", customer: "" },
      dateType: "",
      from: "",
      to: "",
    });
    resetPage();
  };

  const handlePageChange = (nextPage) => {
    if (nextPage < 1 || nextPage > lastPage || nextPage === page) return;
    updateURL({
      filter: activeTab,
      page_no: nextPage,
      items_per_page: itemsPerPage,
    });
  };

  const closeMenu = () => {
    setMenuPos(null);
    updateView({ activeQuotationId: null });
  };

  const openQuotationMenu = (quotation, event) => {
    event.stopPropagation();

    if (view.activeQuotationId === quotation.id) {
      closeMenu();
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const popupHeight = 260;
    const gap = 8;
    const openUp =
      rect.bottom + gap + popupHeight > window.innerHeight &&
      rect.top > popupHeight + gap;

    setMenuPos({
      openUp,
      top: openUp ? undefined : rect.bottom + gap,
      bottom: openUp ? window.innerHeight - rect.top + gap : undefined,
      right: Math.max(8, window.innerWidth - rect.right),
    });
    updateView({ activeQuotationId: quotation.id });
  };

  useEffect(() => {
    if (view.activeQuotationId === null) return;

    const handleOutsideClick = (event) => {
      if (!popupRef.current?.contains(event.target)) {
        setMenuPos(null);
        setView((current) =>
          current.activeQuotationId === null
            ? current
            : { ...current, activeQuotationId: null },
        );
      }
    };

    const handleRepositionClose = () => closeMenu();

    document.addEventListener("pointerdown", handleOutsideClick);
    window.addEventListener("resize", handleRepositionClose);
    window.addEventListener("scroll", handleRepositionClose, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutsideClick);
      window.removeEventListener("resize", handleRepositionClose);
      window.removeEventListener("scroll", handleRepositionClose, true);
    };
  }, [view.activeQuotationId]);

  const getInvoiceStatus = (invoiceStatus) => {
    if (invoiceStatus === "not_sent") return "Not Sent";
    if (invoiceStatus === "approved") return "Approved";
    if (invoiceStatus === "sent") return "Sent";
    if (invoiceStatus === "pending") return "Pending";
    return invoiceStatus;
  };

  /* --------------------------- rows --------------------------- */

  const renderRows = () => {
    const columnCount = customerTab ? 6 : 5;

    if (isError) {
      return (
        <tr className="table-row d-flex justify-content-center">
          <td colSpan={columnCount} role="alert">
            Unable to load quotations. Please try again.
          </td>
        </tr>
      );
    }
    if (isLoading || isFetching) {
      return (
        <tr className="table-row d-flex justify-content-center">
          <td colSpan={columnCount}>Loading quotations...</td>
        </tr>
      );
    }
    if (quotations.length === 0) {
      return (
        <tr className="table-row d-flex justify-content-center">
          <td colSpan={columnCount}>No quotations found.</td>
        </tr>
      );
    }

    return quotations.map((quotation) => {
      const company = getCompany(quotation);
      const contact = getContact(quotation);
      const assignee = getAssignee(quotation);
      const rowStatus = getStatus(quotation);
      const rejectionReason =
        typeof quotation?.rejection_reason === "string"
          ? quotation.rejection_reason.trim()
          : "";
      const isMenuOpen = view.activeQuotationId === quotation?.id;
      const approved = isApproved(quotation);
      console.log(activeTab, approved, canRequestDiscount, "ss");
      return (
        <tr
          key={quotation.id}
          className={`${customerTab ? "es" : "crm"}-quo-row table-row`}
          style={{ cursor: "pointer" }}
          onClick={() =>
            router.push(`/quotations/quotation-detail/${quotation.id}`)
          }
        >
          {/* Id */}
          <td className={styles.orderId} data-label="Id">
            <span className="quotation-id">
              {quotation.quotation_no || quotation.id}
            </span>
          </td>

          {/* Contact */}
          <td className="customer" data-label="Contact">
            <div className="avatar purple">{company.charAt(0)}</div>
            <div>
              <h5>{company}</h5>
              <p>{contact}</p>
            </div>
          </td>

          {/* Plan */}
          <td>
            <div className="plan-info" data-label="Plan">
              <div className="plan-icon">
                <span className={styles.iconCircle}>
                  {SIDEBAR_SERVICES_CONSTANTS?.find(
                    (menu) =>
                      menu?.id ===
                      Number(
                        quotation?.plans?.[0]?.provider_id ||
                          quotation?.provider_id,
                      ),
                  )?.image || "-"}
                </span>
              </div>
              <div>
                <h6>{quotation?.plans?.[0]?.name || "-"}</h6>
                <p className="plan-meta">
                  {quotation.licenses != null && (
                    <span>{quotation.licenses} Licenses</span>
                  )}
                  {quotation.term && <span>{quotation.term}</span>}
                  {getAmount(quotation) !== "" && (
                    <span>₹ {getAmount(quotation)}</span>
                  )}
                  {quotation.discount != null && (
                    <span>{quotation.discount}%</span>
                  )}
                </p>
              </div>
            </div>
            {quotation?.plans?.length > 1 && (
              <p className="plan-meta">
                + {quotation.plans.length - 1} more plans
              </p>
            )}
          </td>

          {/* Status */}
          <td className="status-col" data-label="Status">
            <span className={`badge ${getStatusClass(rowStatus)}`}>
              {rowStatus}
            </span>
            {rejectionReason && (
              <p className={styles.rejectionReason}>
                <strong>Rejection reason:</strong> {rejectionReason}
              </p>
            )}
          </td>

          {customerTab && (
            <td className="status-col" data-label="Invoice">
              <span
                className={`badge ${getStatusClass(getInvoiceStatus(quotation.invoice_status))}`}
              >
                {getInvoiceStatus(quotation.invoice_status) || "-"}
              </span>
            </td>
          )}

          <td className="plan-action" data-label="Assigned To">
            <div className={styles.assignedUser}>
              <div className="user-info">
                <div className={styles.avatarFlex}>
                  <div className="mini-avatar primary">
                    {String(assignee).charAt(0)}
                  </div>
                  <h6 className="m-0">{assignee}</h6>
                </div>
                <small>
                  Follow up on <strong>{getFollowUp(quotation) || " "}</strong>
                </small>
              </div>

              <div
                className={`${styles.actionMenu} actions ${
                  isMenuOpen ? styles.actionMenuOpen : ""
                }`}
                ref={isMenuOpen ? popupRef : null}
              >
                <button
                  className="action-btn"
                  type="button"
                  title="Quotation actions"
                  onClick={(event) => openQuotationMenu(quotation, event)}
                >
                  <LuChevronRight size={24} aria-hidden="true" />
                </button>

                {isMenuOpen && menuPos && (
                  <div
                    className={`${styles.quotationPopup} ${
                      menuPos.openUp ? styles.popupUp : ""
                    }`}
                    style={{
                      position: "fixed",
                      top: menuPos.top,
                      bottom: menuPos.bottom,
                      right: menuPos.right,
                      left: "auto",
                    }}
                    onClick={(event) => event.stopPropagation()}
                  >
                    <div className={styles.popupTitle}>Quotation</div>
                    <div className={styles.popupActions}>
                      <Link
                        href={`/quotations/quotation-detail/${quotation.id}`}
                        className={styles.popupAction}
                        onClick={closeMenu}
                      >
                        <LuEye size={19} />
                        <span>View</span>
                      </Link>

                      <Link
                        href={`/quotations/history/${quotation.id}`}
                        className={styles.popupAction}
                        onClick={closeMenu}
                      >
                        <LuHistory size={19} />
                        <span>History</span>
                      </Link>
                      {!approved && canEditQuotation && (
                        <Link
                          href={`/quotations/update-quotation?qid=${quotation.id}`}
                          className={styles.popupAction}
                          onClick={closeMenu}
                        >
                          <LuPencil size={19} />
                          <span>Edit</span>
                        </Link>
                      )}

                      <button
                        type="button"
                        className={styles.popupAction}
                        disabled={isDownloading}
                        onClick={(event) => {
                          event.stopPropagation();
                          handleDownload(quotation.id);
                          closeMenu();
                        }}
                      >
                        <LuDownload size={19} />
                        <span>Download</span>
                      </button>

                      {!approved && (
                        <button
                          type="button"
                          className={styles.popupAction}
                          onClick={(event) => {
                            event.stopPropagation();
                            setMenuPos(null);
                            updateView({
                              activeQuotationId: null,
                              sendQuotationId: quotation.id,
                              sendMode: "quotation",
                            });
                          }}
                        >
                          <LuMail size={19} />
                          <span>Send</span>
                        </button>
                      )}
                    </div>

                    {approved && (
                      <div className={styles.quotationPopupInvoice}>
                        <div
                          className={`${styles.popupTitle} ${styles.invoiceTitle}`}
                        >
                          Invoice
                        </div>
                        <div
                          className={`${styles.popupActions} ${styles.invoiceActions}`}
                        >
                          <button
                            type="button"
                            className={styles.popupAction}
                            disabled={isDownloading}
                            onClick={(event) => {
                              event.stopPropagation();
                              handleInvoiceDownload(quotation.id);
                              closeMenu();
                            }}
                          >
                            <LuDownload size={19} />
                            <span>Download</span>
                          </button>

                          <button
                            type="button"
                            className={styles.popupAction}
                            onClick={(event) => {
                              event.stopPropagation();
                              setMenuPos(null);
                              updateView({
                                activeQuotationId: null,
                                sendQuotationId: quotation.id,
                                sendMode: "invoice",
                              });
                            }}
                          >
                            <LuMail size={19} />
                            <span>Email</span>
                          </button>
                        </div>
                      </div>
                    )}
                    {activeTab !== "discount" &&
                      !approved &&
                      canRequestDiscount && (
                        <button
                          type="button"
                          className={styles.discountBtn}
                          disabled={Boolean(quotation?.discount_sent)}
                          title={
                            quotation.discount_sent
                              ? "Discount request already sent"
                              : undefined
                          }
                          onClick={(event) => {
                            event.stopPropagation();
                            if (quotation.discount_sent) return;
                            setMenuPos(null);
                            updateView({
                              activeQuotationId: null,
                              discountQuotationId: quotation.id,
                            });
                          }}
                        >
                          <LuCornerUpRight size={18} />
                          <span>Send for more discount</span>
                        </button>
                      )}
                  </div>
                )}
              </div>
            </div>
          </td>
        </tr>
      );
    });
  };

  /* ---------------------------- render ---------------------------- */

  if (!canSeeQuotations) return null;

  return (
    <div className="content">
      <div className="page-header">
        <div>
          <div className="breadcrumb welcome-text">
            <p>
              <Link href="/">Dashboard</Link>
              <span>/</span>
            </p>
          </div>
          <h2>Quotations</h2>
        </div>
        {canCreateQuotation && (
          <div className={styles.crmActions}>
            <Link
              href="/quotations/add-quotation"
              className={`${styles.crmActionBtn} ${styles.active}`}
            >
              <AiOutlineFileAdd size={20} />
              <span>Add Quotations</span>
            </Link>
          </div>
        )}
      </div>

      <section className="common-table-section crm-quo-list">
        {/* Tabs */}
        <div className={styles.crmLeadTabs} role="tablist">
          {visibleTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={activeTab === tab.key ? styles.active : ""}
              onClick={() => selectTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="common-table-card">
          {/* Header + search */}
          <div
            className={`common-table-header ${
              customerTab ? "es" : "crm"
            }-quo-header`}
          >
            <div className={`${customerTab ? "es" : "crm"}-quo-title`}>
              <p>
                Showing{" "}
                <strong>
                  {rangeFrom} - {rangeTo}
                </strong>{" "}
                from <strong>{total}</strong> Quotations
              </p>
            </div>
            <form
              className="table-search"
              onSubmit={(event) => event.preventDefault()}
            >
              <input
                type="search"
                name="search"
                value={view.search}
                onChange={(event) => {
                  updateView({ search: event.target.value });
                  resetPage();
                }}
                placeholder="Search by Quotation"
                autoComplete="off"
                className={styles.searchInput}
              />
              <LuSearch size={24} aria-hidden="true" />
            </form>
          </div>

          {/* Filter panel */}
          <div
            className="table-filter-wrap"
            id="filterPanel"
            style={{ display: view.filterOpen ? undefined : "none" }}
          >
            <div className="filter-grid">
              <div className="filter-group">
                <h6>Date Type :</h6>
                <div className="filter-options">
                  <select
                    value={view.dateType}
                    onChange={(event) => {
                      updateView({ dateType: event.target.value });
                      resetPage();
                    }}
                  >
                    <option value="">Select</option>
                    {dateTypeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="filter-group">
                <h6>Date Range :</h6>
                <div className="date-range">
                  <div className="date-input">
                    <input
                      aria-label="From date"
                      type="date"
                      value={view.from}
                      onChange={(event) => {
                        updateView({ from: event.target.value });
                        resetPage();
                      }}
                    />
                  </div>
                  <div className="date-input">
                    <input
                      aria-label="To date"
                      type="date"
                      value={view.to}
                      onChange={(event) => {
                        updateView({ to: event.target.value });
                        resetPage();
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="filter-group">
                <h6>
                  {activeTab === "discount" ? "Discount Status :" : "Status :"}
                </h6>
                <div className="filter-options">
                  <select
                    value={
                      activeTab === "discount"
                        ? view.discountFilter === "all"
                          ? ""
                          : view.discountFilter
                        : view.statusFilter[activeTab] || ""
                    }
                    onChange={(event) => {
                      if (activeTab === "discount") {
                        updateView({
                          discountFilter: event.target.value || "all",
                        });
                      } else {
                        updateView({
                          statusFilter: {
                            ...view.statusFilter,
                            [activeTab]: event.target.value,
                          },
                        });
                      }
                      resetPage();
                    }}
                  >
                    <option value="">Select</option>
                    {statusOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Filter toggle */}
          <div className="table-filter">
            <div className="border-line"></div>
            <button
              className={`filter-btn ${view.filterOpen ? "is-open" : ""}`}
              type="button"
              onClick={() => updateView({ filterOpen: !view.filterOpen })}
            >
              <span>{view.filterOpen ? "Close" : "Filters"}</span>
            </button>
            {view.filterOpen && (
              <button
                className="filter-btn"
                type="button"
                onClick={resetFilters}
              >
                <LuRotateCcw size={15} aria-hidden="true" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Discount sub-tabs */}
          {activeTab === "discount" && (
            <div className={styles.partnerTabsWrap}>
              <div className={styles.partnerTabs}>
                {DISCOUNT_TABS.map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    className={`${styles.partnerTab} ${
                      view.discountFilter === key ? styles.active : ""
                    }`}
                    onClick={() => {
                      updateView({ discountFilter: key });
                      resetPage();
                    }}
                  >
                    {label} (
                    <span className="tab-count">
                      {discountCounts[key] ?? 0}
                    </span>
                    )
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Table */}
          <table className={tableClass}>
            <thead>
              <tr className="table-head">
                <td className={styles.orderId}>Id</td>
                <td className={styles.orderId}>Contact Information</td>
                <td className={styles.orderId}>Plan</td>
                <td className="status-col">Status</td>
                {customerTab && <td className="status-col">Invoice</td>}
                <td className="status-col">Assigned To</td>
              </tr>
            </thead>
            <tbody className="table-body">{renderRows()}</tbody>
          </table>

          <div className="table-pagination">
            <Pagination
              page={currentPage}
              total={total}
              perPage={perPage}
              lastPage={lastPage}
              onChange={handlePageChange}
              disabled={isLoading || isFetching}
              hideOnSinglePage={false}
            />
          </div>
        </div>
      </section>

      <SendQuotationPopup
        isOpen={view.sendQuotationId !== null && Boolean(sendQuotation)}
        onClose={() =>
          updateView({ sendQuotationId: null, sendMode: "quotation" })
        }
        quotation={sendQuotation}
        mode={view.sendMode}
        title={view.sendMode === "invoice" ? "Send Invoice" : "Send Quotation"}
      />

      <DiscountRequestPopup
        isOpen={view.discountQuotationId !== null && Boolean(discountQuotation)}
        onClose={() => updateView({ discountQuotationId: null })}
        quotation={discountQuotation}
      />
    </div>
  );
};

export default Quotation;
