import React, { useState } from "react";
import Link from "next/link";
import {
  FiTrendingUp,
  FiUsers,
  FiBriefcase,
  FiFileText,
  FiActivity,
  FiEye,
  FiDownload,
} from "react-icons/fi";
import styles from "@/components/reports/report-category/ReportCategory.module.css";
import { useExportReportMutation } from "@/redux/apis/reportsApi";
import { useToast } from "@/custom-hooks/toast/ToastProvider";

const ICONS = {
  "trending-up": FiTrendingUp,
  users: FiUsers,
  briefcase: FiBriefcase,
  "file-text": FiFileText,
  activity: FiActivity,
};

const toLocalHref = (href) => {
  if (!href) return "/reports";
  const path = href.startsWith("http")
    ? new URL(href).pathname
    : href;
  const slug = path.split("/").filter(Boolean).pop();
  return slug ? `/reports/${slug}` : "/reports";
};

const ReportCategory = ({ categories = [], reports = [], isLoading = false }) => {
  const categoryList = Array.isArray(categories) ? categories : [];
  const reportList = Array.isArray(reports) ? reports : [];
  const { showToast } = useToast();
  const [exportReport] = useExportReportMutation();
  const [downloadingKey, setDownloadingKey] = useState("");

  const handleExport = async (report) => {
    const exportUrl = report.export;
    const key = report.key || report.title || "report";
    if (!exportUrl || downloadingKey) return;

    setDownloadingKey(key);

    try {
      const response = await exportReport({
        url: exportUrl,
        filename: `${key}.csv`,
      }).unwrap();

      if (response?.success === false || !(response?.blob instanceof Blob)) {
        showToast(response?.message || "Unable to export report.", "error");
        return;
      }

      const url = URL.createObjectURL(response.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = response.filename || `${key}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      showToast(
        error?.data?.message || error?.message || "Unable to export report.",
        "error",
      );
    } finally {
      setDownloadingKey("");
    }
  };

  return (
    <>
      <h3 className={styles.rptSectionTitle}>Report Categories</h3>

      <div className={styles.rptCats}>
        {categoryList.map(({ icon, title, desc, tone, href, links }) => {
          const Icon = ICONS[icon] || FiFileText;

          return (
            <div
              key={title}
              className={`${styles.rptCat} ${styles[`tone-${tone}`] || ""}`}
            >
              <div className={styles.rptCatIcon}>
                <Icon size={24} aria-hidden="true" />
              </div>
              <h4>{title}</h4>
              <p>{desc}</p>

              <div className={styles.rptCatLinks}>
                {links?.map((link) => (
                  <Link key={link.text} href={toLocalHref(link.href)}>
                    {link.text}
                  </Link>
                ))}
              </div>

              <Link href={toLocalHref(href)} className={styles.rptCatMore}>
                View Reports →
              </Link>
            </div>
          );
        })}
      </div>

      <section className={styles.reportList} aria-labelledby="full-report-list">
        <div className={styles.reportListCard}>
          <h3 id="full-report-list">Full report list</h3>
          <p>Open any report or download CSV instantly</p>

          {isLoading ? (
            <p className={styles.reportEmpty}>Loading reports...</p>
          ) : reportList.length === 0 ? (
            <p className={styles.reportEmpty}>No reports available.</p>
          ) : (
            <div className={styles.reportTableWrap}>
              <table className={styles.reportTable}>
                <thead>
                  <tr>
                    <th>Report</th>
                    <th>Group</th>
                    <th>Records</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reportList.map((report) => {
                    const title = report.title || "Report";
                    const key = report.key || "";

                    return (
                      <tr key={key || title}>
                        <td>
                          <div className={styles.reportName}>
                            <strong>{title}</strong>
                            {key ? <span>{key}</span> : null}
                          </div>
                        </td>
                        <td>{report.group || "—"}</td>
                        <td>{report.count ?? 0}</td>
                        <td>
                          <div className={styles.reportActions}>
                            <Link
                              href={toLocalHref(report.href || key)}
                              className={styles.reportAction}
                              aria-label={`View ${title}`}
                            >
                              <FiEye size={16} aria-hidden="true" />
                            </Link>
                            <button
                              type="button"
                              className={styles.reportAction}
                              aria-label={`Export ${title}`}
                              disabled={!report.export || downloadingKey === (key || title)}
                              onClick={() => handleExport(report)}
                            >
                              <FiDownload size={16} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
};

export default ReportCategory;
