"use client";

import React, { useState } from "react";
import styles from "@/components/manage/crm-setting/crmSetting.module.css";
import {
  useCompanyProfileQuery,
  useUpdateBankDetailsMutation,
} from "@/redux/apis/crmSettingsApi";
import { useToast } from "@/custom-hooks/toast/ToastProvider";

const BANK_FIELDS = [
  { name: "bank_name", label: "Bank Name" },
  { name: "account_no", label: "Account No." },
  { name: "branch", label: "Branch" },
  { name: "ifsc", label: "IFSC" },
];

const CompanyBankDetail = () => {
  const { showToast } = useToast();
  const {
    data: companyBankDetail,
    isLoading,
    isError,
    refetch,
  } = useCompanyProfileQuery();

  const savedBank = companyBankDetail?.data?.bank;

  const [updateBankDetails, { isLoading: isUpdatingBankDetails }] =
    useUpdateBankDetailsMutation();

  const [edits, setEdits] = useState({});
  const bank = { ...savedBank, ...edits };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setEdits((prev) => ({ ...prev, [name]: value }));
  };

  const handleUpdateBankDetails = async (e) => {
    e.preventDefault();

    const body = Object.fromEntries(
      BANK_FIELDS.map(({ name }) => [name, String(bank[name] ?? "").trim()]),
    );

    if (Object.values(body).some((value) => !value)) {
      showToast("Please fill in all bank details", "error");
      return;
    }

    try {
      const response = await updateBankDetails({ body }).unwrap();

      if (!response.success) {
        showToast(response.message || "Could not update bank details", "error");
        return;
      }

      showToast(
        response.message || "Bank details updated successfully",
        "success",
      );
      await refetch();
      setEdits({});
    } catch (error) {
      console.error("Error updating bank details:", error);
      showToast(
        error?.data?.message || "Could not update bank details",
        "error",
      );
    }
  };

  const isBusy = isLoading || isUpdatingBankDetails;

  return (
    <div className={styles.profileCard}>
      <form onSubmit={handleUpdateBankDetails}>
        <h5 className={styles.title}>Company bank details</h5>
        <p className={styles.note}>
          Shown under &quot;Company&apos;s Bank Details&quot; on all invoices
          (CRM tax / proforma invoices, order invoices, PO tax invoices).
          {savedBank && (
            <>
              <br />
              {savedBank.is_custom ? (
                savedBank.updated_at && (
                  <>Last updated: {savedBank.updated_at}</>
                )
              ) : (
                <>
                  <strong>Not saved yet</strong> — invoices currently use the
                  default values below.
                </>
              )}
            </>
          )}
        </p>

        {isError && (
          <p className={styles.note}>
            Could not load bank details. Please refresh the page.
          </p>
        )}

        <div className={styles.fields}>
          {BANK_FIELDS.map((field) => (
            <div key={field.name}>
              <label htmlFor={field.name} className={styles.label}>
                {field.label} <span>*</span>
              </label>
              <input
                type="text"
                className={styles.input}
                id={field.name}
                name={field.name}
                value={bank[field.name] ?? ""}
                onChange={handleChange}
                disabled={isBusy}
                required
              />
            </div>
          ))}
        </div>

        <div className="w-100 ">
          <button
            type="submit"
            className={styles.button}
            disabled={isBusy || isError}
          >
            {isUpdatingBankDetails ? "Saving..." : "Save bank details"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default CompanyBankDetail;
