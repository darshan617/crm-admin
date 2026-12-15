import React, { useEffect, useMemo, useRef, useState } from "react";
import styles from "./CreateEmployeeForm.module.css";
import { FiEye, FiEyeOff, FiUpload, FiUser } from "react-icons/fi";
import {
  useCreateEmployeeMutation,
  useGetEmployeeCreateFormQuery,
  useGetEmployeeQuery,
  useUpdateEmployeeMutation,
} from "@/redux/apis/employeeApi";
import { useToast } from "@/custom-hooks/toast/ToastProvider";
import usePermissions from "@/custom-hooks/permissions/usePermissions";
import { useRouter } from "next/router";

const mapOptions = (items) =>
  (Array.isArray(items) ? items : [])
    .map((item) => ({
      value: item?.id == null ? "" : String(item.id),
      label: item?.name == null ? String(item?.id ?? "") : String(item.name),
    }))
    .filter((item) => item.value !== "");

const unwrapValue = (value) => {
  if (value == null) return "";
  if (typeof value === "object") {
    if (value.id != null && value.id !== "") return String(value.id);
    if (value.name != null && value.name !== "") return String(value.name);
    return "";
  }

  return String(value);
};

const matchOptionValue = (value, options) => {
  const text = unwrapValue(value);
  if (!text) return "";

  const match = options.find(
    (option) =>
      option.value === text ||
      option.label.toLowerCase() === text.toLowerCase(),
  );

  return match ? match.value : text;
};

const withCurrentValue = (options, value) => {
  if (!value || options.some((option) => option.value === value)) {
    return options;
  }

  return [{ value, label: value }, ...options];
};

const getAvatarUrl = (avatar) => {
  if (!avatar || typeof avatar !== "string") return "";

  if (
    avatar.startsWith("http://") ||
    avatar.startsWith("https://") ||
    avatar.startsWith("blob:") ||
    avatar.startsWith("data:")
  ) {
    return avatar;
  }

  const base = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "").replace(
    /\/+$/,
    "",
  );

  if (!base) return "";

  return `${base}/${avatar.replace(/^\/+/, "")}`;
};

const CreateEmployeeForm = ({ employeeId }) => {
  const router = useRouter();
  const { showToast } = useToast();
  const { canAdd, canEdit, ready } = usePermissions();
  const imageInputRef = useRef(null);
  const hydratedRef = useRef(false);
  const isEdit = Boolean(employeeId);
  const allowed =
    ready && (isEdit ? canEdit("employees") : canAdd("employees"));
  const [showPassword, setShowPassword] = useState(false);
  const [imagePreview, setImagePreview] = useState("");
  const [avatar, setAvatar] = useState(null);
  const [formState, setFormState] = useState({
    name: "",
    mobile: "",
    email: "",
    password: "",
    role: "",
    manager: "",
    max_quot_discount: "",
    revenue_target: "",
    shift_start: "09:30",
    shift_end: "18:30",
    status: "active",
    jd_lead_assign: "no",
  });
  const [error, setError] = useState(null);
  const {
    data,
    isLoading: isFetching,
    isUninitialized,
    isError,
  } = useGetEmployeeQuery(
    { id: employeeId },
    { skip: !employeeId || !allowed },
  );
  const {
    data: createFormData,
    isLoading: isFormLoading,
    isUninitialized: isFormUninitialized,
    isError: isFormError,
  } = useGetEmployeeCreateFormQuery(undefined, { skip: !allowed });
  const [createEmployee, { isLoading: isCreating }] =
    useCreateEmployeeMutation();
  const [updateEmployee, { isLoading: isUpdating }] =
    useUpdateEmployeeMutation();
  const isSaving = isCreating || isUpdating;

  const employee = useMemo(() => {
    const payload = data?.data?.employee || data?.employee || data?.data;

    if (!payload || Array.isArray(payload) || payload.id == null) return null;

    return payload;
  }, [data]);

  const optionLists = useMemo(() => {
    const options = createFormData?.data?.options || {};

    return {
      roles: mapOptions(options.roles),
      managers: mapOptions(options.managers),
      status: mapOptions(options.status),
      jdLeadAssign: mapOptions(options.jd_lead_assign),
    };
  }, [createFormData]);

  useEffect(() => {
    hydratedRef.current = false;
  }, [employeeId]);

  useEffect(() => {
    if (hydratedRef.current) return;
    if (!createFormData && !isFormError) return;
    if (isEdit && !employee) return;

    const source = isEdit ? employee : createFormData?.data?.employee || {};

    setFormState({
      name: source?.name || "",
      mobile: String(source?.mobile || "")
        .replace(/\D/g, "")
        .slice(0, 10),
      email: source?.email || "",
      password: "",
      role: matchOptionValue(source?.role, optionLists.roles),
      manager: matchOptionValue(
        source?.manager_id ?? source?.manager,
        optionLists.managers,
      ),
      max_quot_discount:
        source?.max_quot_discount == null
          ? ""
          : String(source.max_quot_discount),
      revenue_target:
        source?.revenue_target == null ? "" : String(source.revenue_target),
      shift_start: String(source?.shift_start || "09:30").slice(0, 5),
      shift_end: String(source?.shift_end || "18:30").slice(0, 5),
      status:
        matchOptionValue(source?.status || "active", optionLists.status) ||
        "active",
      jd_lead_assign:
        matchOptionValue(
          source?.jd_lead_assign || "no",
          optionLists.jdLeadAssign,
        ) || "no",
    });
    setAvatar(null);
    setImagePreview(isEdit ? getAvatarUrl(employee?.avatar_url) : "");
    setError(null);
    hydratedRef.current = true;
  }, [createFormData, employee, employeeId, isEdit, isFormError, optionLists]);

  const roleOptions = useMemo(
    () => withCurrentValue(optionLists.roles, formState.role),
    [optionLists.roles, formState.role],
  );

  const managerOptions = useMemo(
    () => withCurrentValue(optionLists.managers, formState.manager),
    [optionLists.managers, formState.manager],
  );

  const statusOptions = useMemo(
    () => withCurrentValue(optionLists.status, formState.status),
    [optionLists.status, formState.status],
  );

  const jdLeadAssignOptions = useMemo(
    () => withCurrentValue(optionLists.jdLeadAssign, formState.jd_lead_assign),
    [optionLists.jdLeadAssign, formState.jd_lead_assign],
  );

  const handleChange = (e) => {
    const { name, value } = e?.target;

    setFormState((prev) => ({
      ...prev,
      [name]: name === "mobile" ? value.replace(/\D/g, "").slice(0, 10) : value,
    }));
    setError((current) => ({
      ...current,
      [name]: null,
    }));
  };

  const handleImageChange = (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;

    const extension = file?.name?.split(".").pop()?.toLowerCase();
    const allowedTypes = ["jpeg", "jpg", "png", "gif", "webp", "svg"];

    if (!allowedTypes.includes(extension)) {
      setError((current) => ({
        ...current,
        avatar: "Please choose a JPEG, PNG, GIF, WEBP, or SVG image.",
      }));
      e.target.value = "";
      return;
    }

    if (file?.size > 5 * 1024 * 1024) {
      setError((current) => ({
        ...current,
        avatar: "Image must be 5MB or smaller.",
      }));
      e.target.value = "";
      return;
    }

    setAvatar(file);
    setError((current) => ({
      ...current,
      avatar: null,
    }));

    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const validateForm = () => {
    const newError = {};

    if (!formState?.name?.trim()) {
      newError.name = "Please enter name.";
    }

    if (!formState?.mobile?.trim()) {
      newError.mobile = "Please enter phone number.";
    } else if (formState?.mobile?.length < 10) {
      newError.mobile = "Please enter a valid phone number.";
    }

    if (!formState?.email?.trim()) {
      newError.email = "Please enter email.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formState?.email)) {
      newError.email = "Please enter a valid email.";
    }

    if (!isEdit && !formState?.password) {
      newError.password = "Please enter password.";
    } else if (formState?.password && formState?.password?.length < 6) {
      newError.password = "Password must be at least 6 characters.";
    }

    if (!formState?.role) {
      newError.role = "Please select a role.";
    }

    // if (!formState?.max_quot_discount?.trim()) {
    //   newError.max_quot_discount = "Please enter max quot discount.";
    // }

    if (!formState?.status) {
      newError.status = "Please select status.";
    }

    setError(newError);

    if (Object.keys(newError).length > 0) {
      showToast("Please fill all required fields in the form.", "error");
      return false;
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!allowed) return;
    if (!validateForm()) return;

    try {
      const fields = {
        name: formState?.name,
        email: formState?.email,
        mobile: formState?.mobile,
        role: formState?.role,
        manager: formState?.manager,
        max_quot_discount: formState?.max_quot_discount,
        revenue_target: formState?.revenue_target,
        shift_start: formState?.shift_start,
        shift_end: formState?.shift_end,
        status: formState?.status || "active",
        jd_lead_assign: formState?.jd_lead_assign,
      };

      if (!isEdit || formState?.password) {
        fields.password = formState?.password;
      }

      let body = fields;

      if (avatar) {
        const formData = new FormData();
        Object.entries(fields).forEach(([key, value]) => {
          formData.append(key, value ?? "");
        });
        formData.append("avatar", avatar);
        body = formData;
      }

      const res = isEdit
        ? await updateEmployee({ id: employeeId, body }).unwrap()
        : await createEmployee({ body }).unwrap();

      if (res?.success) {
        showToast(res?.message, "success");
        router?.push("/manage/employee");
      } else {
        showToast(res?.message || res?.error?.message, "error");
      }
    } catch (submitError) {
      console.log(submitError, "Error in handleSubmit");

      const fieldErrors = submitError?.data?.errors;
      if (fieldErrors) {
        const newError = {};
        Object.keys(fieldErrors).forEach((key) => {
          newError[key] = Array.isArray(fieldErrors[key])
            ? fieldErrors[key][0]
            : fieldErrors[key];
        });
        setError(newError);
      }

      showToast(submitError?.data?.message, "error");
    }
  };

  const isFormPending = isFormLoading || isFormUninitialized;

  if (!allowed) return null;

  if ((isEdit && !employee) || isFormPending) {
    return (
      <div className={styles.card}>
        {isFormPending || isFetching || isUninitialized ? (
          <p className={styles.imageHint}>
            {isEdit ? "Loading employee..." : "Loading form..."}
          </p>
        ) : (
          <p className={styles.errorMessage}>
            {isError
              ? "Unable to load employee."
              : "Employee details were not found."}
          </p>
        )}
      </div>
    );
  }

  if (!isEdit && isFormError) {
    return (
      <div className={styles.card}>
        <p className={styles.errorMessage}>Unable to load employee form.</p>
      </div>
    );
  }

  return (
    <form
      className={styles.card}
      onSubmit={handleSubmit}
      autoComplete="off"
      noValidate
    >
      <section>
        <h2 className={styles.sectionTitle}>Account image</h2>

        <div className={styles.imageRow}>
          <div className={styles.avatar}>
            {imagePreview ? (
              <img src={imagePreview} alt="Selected employee" />
            ) : (
              <FiUser size={28} />
            )}
          </div>

          <div>
            <button
              type="button"
              className={styles.chooseImage}
              onClick={() => imageInputRef.current?.click()}
            >
              <FiUpload size={15} />
              Choose Image
            </button>
            <p className={styles.imageHint}>
              JPEG, PNG, GIF, WEBP or SVG. Maximum size 5MB.
            </p>
            {error?.avatar && (
              <p className={styles.errorMessage}>{error.avatar}</p>
            )}
            <input
              ref={imageInputRef}
              className={styles.fileInput}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp,image/svg+xml"
              onChange={handleImageChange}
            />
          </div>
        </div>
      </section>

      <section>
        <h2 className={styles.sectionTitle}>Employee Information</h2>

        <div className={styles.grid}>
          <label className={styles.field}>
            <span className={styles.label}>
              Name <span className={styles.required}>*</span>
            </span>
            <input
              className={styles.input}
              name="name"
              value={formState?.name}
              onChange={handleChange}
            />
            {error?.name && <p className={styles.errorMessage}>{error.name}</p>}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>
              Phone Number <span className={styles.required}>*</span>
            </span>
            <div className={styles.phoneField}>
              <span className={styles.phoneCode}>+91</span>
              <input
                className={`${styles.input} ${styles.phoneInput}`}
                name="mobile"
                inputMode="numeric"
                value={formState?.mobile}
                onChange={handleChange}
              />
            </div>
            {error?.mobile && (
              <p className={styles.errorMessage}>{error.mobile}</p>
            )}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>
              Email <span className={styles.required}>*</span>
            </span>
            <input
              className={styles.input}
              type="email"
              name="email"
              value={formState?.email}
              onChange={handleChange}
            />
            {error?.email && (
              <p className={styles.errorMessage}>{error.email}</p>
            )}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>
              Password {!isEdit && <span className={styles.required}>*</span>}
            </span>
            <div className={styles.passwordWrap}>
              <input
                className={`${styles.input} ${styles.passwordInput}`}
                type={showPassword ? "text" : "password"}
                name="password"
                value={formState?.password}
                onChange={handleChange}
                autoComplete="new-password"
                placeholder={
                  isEdit ? "Leave blank to keep current password" : ""
                }
              />
              <button
                type="button"
                className={styles.toggle}
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
              </button>
            </div>
            {isEdit && (
              <p className={styles.imageHint}>
                Leave blank to keep the current password.
              </p>
            )}
            {error?.password && (
              <p className={styles.errorMessage}>{error.password}</p>
            )}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>
              Role <span className={styles.required}>*</span>
            </span>
            <select
              className={`${styles.select} ${formState?.role ? "" : styles.placeholder}`}
              name="role"
              value={formState?.role}
              onChange={handleChange}
            >
              <option value="">Select Role</option>
              {roleOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {error?.role && <p className={styles.errorMessage}>{error.role}</p>}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Manager</span>
            <select
              className={`${styles.select} ${formState?.manager ? "" : styles.placeholder}`}
              name="manager"
              value={formState?.manager}
              onChange={handleChange}
            >
              <option value="">Select Manager</option>
              {managerOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {error?.manager && (
              <p className={styles.errorMessage}>{error.manager}</p>
            )}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Max Quot Discount</span>
            <input
              className={styles.input}
              name="max_quot_discount"
              placeholder="e.g. 10%"
              value={formState?.max_quot_discount}
              onChange={handleChange}
            />
            {/* {error?.max_quot_discount && (
              <p className={styles.errorMessage}>{error.max_quot_discount}</p>
            )} */}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Revenue Target</span>
            <input
              className={`${styles.input} ${styles.numberInput}`}
              type="number"
              name="revenue_target"
              min="0"
              step="any"
              placeholder="e.g. 500000"
              value={formState?.revenue_target}
              onChange={handleChange}
            />
            {error?.revenue_target && (
              <p className={styles.errorMessage}>{error.revenue_target}</p>
            )}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Shift Start</span>
            <input
              className={styles.input}
              type="time"
              name="shift_start"
              value={formState?.shift_start}
              onChange={handleChange}
            />
            {error?.shift_start && (
              <p className={styles.errorMessage}>{error.shift_start}</p>
            )}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>Shift End</span>
            <input
              className={styles.input}
              type="time"
              name="shift_end"
              value={formState?.shift_end}
              onChange={handleChange}
            />
            {error?.shift_end && (
              <p className={styles.errorMessage}>{error.shift_end}</p>
            )}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>
              Status <span className={styles.required}>*</span>
            </span>
            <select
              className={styles.select}
              name="status"
              value={formState?.status}
              onChange={handleChange}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {error?.status && (
              <p className={styles.errorMessage}>{error.status}</p>
            )}
          </label>

          <label className={styles.field}>
            <span className={styles.label}>JD Lead Assign</span>
            <select
              className={styles.select}
              name="jd_lead_assign"
              value={formState?.jd_lead_assign}
              onChange={handleChange}
            >
              {jdLeadAssignOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {error?.jd_lead_assign && (
              <p className={styles.errorMessage}>{error.jd_lead_assign}</p>
            )}
          </label>
        </div>
      </section>

      <div className={styles.actions}>
        <button type="submit" className={styles.saveButton} disabled={isSaving}>
          {isSaving ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
};

export default CreateEmployeeForm;
