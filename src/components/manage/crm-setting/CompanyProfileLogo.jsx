import { useRef, useState } from "react";
import Image from "next/image";
import { FiExternalLink, FiImage } from "react-icons/fi";
import { LuCloudUpload } from "react-icons/lu";
import { RxCross2 } from "react-icons/rx";

import styles from "@/components/manage/crm-setting/crmSetting.module.css";
import { useToast } from "@/custom-hooks/toast/ToastProvider";
import {
  useCompanyProfileQuery,
  useUploadCompanyProfileLogoMutation,
} from "@/redux/apis/crmSettingsApi";
import { useMyProfileQuery } from "@/redux/apis/authApi";
import useAuthenticatedImage from "@/custom-hooks/useAuthenticatedImage";

const getLogoUrl = (logo) => {
  const url =
    typeof logo === "string"
      ? logo
      : logo?.url || logo?.logo_url || logo?.path || "";

  if (!url || typeof url !== "string") return null;
  if (/^(https?:|blob:|data:)/i.test(url)) return url;

  const imageBase = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "").replace(
    /\/+$/,
    "",
  );

  if (imageBase) return `${imageBase}/${url.replace(/^\/+/, "")}`;

  const backendBase = process.env.NEXT_PUBLIC_BACKEND_BASE_URL || "";
  try {
    return new URL(url, `${new URL(backendBase).origin}/`).href;
  } catch {
    return url;
  }
};

function CompanyLogoPreview({ urls }) {
  const { src, error } = useAuthenticatedImage(urls);

  if (error || !src) {
    return (
      <div
        className={styles.profileCurrentIcon}
        title={error ? "Unable to load company logo preview" : undefined}
      >
        <FiImage size={22} />
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt="Current company logo"
      width={42}
      height={42}
      unoptimized
    />
  );
}

export default function CompanyProfileLogo({ canEdit }) {
  const { showToast } = useToast();
  const fileInputRef = useRef(null);
  const { data, isLoading, isFetching, isError, refetch } =
    useCompanyProfileQuery();
  const { data: userProfileResponse } = useMyProfileQuery();
  const [uploadCompanyProfileLogo, { isLoading: isSaving }] =
    useUploadCompanyProfileLogoMutation();

  const [logoFile, setLogoFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);

  const profile = data?.data || data || {};
  const logo = profile.logo || {};
  const existingUrl = getLogoUrl(
    logo.url ||
      logo.logo_url ||
      logo.path ||
      profile.logo_url ||
      profile.company_logo_url ||
      profile.company_logo ||
      (typeof profile.logo === "string" ? profile.logo : ""),
  );
  const userProfile = userProfileResponse?.data || {};
  const userProfileLogo = userProfile.company_profile?.logo || {};
  const logoUrlCandidates = [
    existingUrl,
    getLogoUrl(userProfileLogo),
    getLogoUrl(userProfile.company_logo_url),
    getLogoUrl(userProfile.company_logo),
  ].filter((url, index, urls) => url && urls.indexOf(url) === index);
  const existingName =
    logo.name || logo.file_name || profile.logo_name || "Company logo";
  const showBusy = isLoading || isFetching;

  const validateAndSetFile = (file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      showToast("Please select an image file.", "error");
      return;
    }

    setLogoFile(file);
  };

  const handleFileChange = (event) => {
    validateAndSetFile(event.target.files?.[0] || null);
    event.target.value = "";
  };

  const handleDragOver = (event) => {
    event.preventDefault();
    if (!canEdit) return;
    setIsDragging(true);
  };

  const handleDragLeave = (event) => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setIsDragging(false);
    if (!canEdit) return;
    validateAndSetFile(event.dataTransfer.files?.[0] || null);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!canEdit) return;

    if (!logoFile) {
      showToast("Please choose an image to upload.", "error");
      return;
    }

    const body = new FormData();
    body.append("company_logo", logoFile);

    try {
      await uploadCompanyProfileLogo({ body }).unwrap();
      showToast("Company logo saved successfully", "success");
      setLogoFile(null);
    } catch (error) {
      showToast(
        error?.data?.message || "Unable to save company logo",
        "error",
      );
    }
  };

  return (
    <form className={styles.profileCard} onSubmit={handleSave}>
      <p className={styles.profileHint}>
        Upload / replace the company logo used across the application.
      </p>

      {showBusy ? (
        <div className={styles.profileEmpty}>Loading company logo...</div>
      ) : isError ? (
        <div className={styles.profileEmpty}>
          <p>Unable to fetch company logo.</p>
          <button type="button" onClick={() => refetch()}>
            Try Again
          </button>
        </div>
      ) : logoUrlCandidates.length ? (
        <div className={styles.profileCurrent}>
          <div className={styles.profileLogoPreview}>
            <CompanyLogoPreview
              key={logoUrlCandidates.join("|")}
              urls={logoUrlCandidates}
            />
          </div>
          <div className={styles.profileCurrentMeta}>
            <strong>{existingName}</strong>
            <span>{logo.source || "Currently used across the application"}</span>
          </div>
          <a
            href={existingUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.profileViewBtn}
          >
            <FiExternalLink size={14} />
            View
          </a>
        </div>
      ) : (
        <div className={styles.profileCurrent}>
          <div className={styles.profileCurrentIcon}>
            <FiImage size={22} />
          </div>
          <div className={styles.profileCurrentMeta}>
            <strong>No company logo uploaded yet</strong>
          </div>
        </div>
      )}

      {canEdit && (
        <>
          <button
            type="button"
            className={`${styles.profileDropzone} ${
              isDragging ? styles.profileDropzoneActive : ""
            }`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            aria-label="Select a company logo image"
          >
            <div className={styles.profileDropIcon}>
              <LuCloudUpload size={28} />
            </div>
            <div className={styles.profileDropText}>
              Click or drag image here
            </div>
            <div className={styles.profileDropFormat}>Image files only</div>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            hidden
            onChange={handleFileChange}
          />

          {logoFile && (
            <div className={styles.profileSelected}>
              <div className={styles.profileSelectedTitle}>Selected file</div>
              <div className={styles.profileSelectedRow}>
                <span>{logoFile.name}</span>
                <button
                  type="button"
                  className={styles.profileRemoveBtn}
                  aria-label="Remove selected logo"
                  onClick={() => setLogoFile(null)}
                >
                  <RxCross2 />
                </button>
              </div>
            </div>
          )}

          <div className={styles.profileActions}>
            <button
              type="submit"
              className={styles.profileSaveBtn}
              disabled={isSaving || !logoFile}
            >
              {isSaving ? "Saving..." : "Save company logo"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
