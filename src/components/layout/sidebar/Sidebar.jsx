import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/router";
import { FiChevronDown, FiMessageSquare } from "react-icons/fi";
import { SIDEBAR_CHAT, SIDEBAR_SECTIONS } from "@/constants/sidebar";
import styles from "./Sidebar.module.css";
import usePermissions from "@/custom-hooks/permissions/usePermissions";
import { useMonthlyTargetQuery } from "@/redux/apis/crmDeals";
import {
  useAttendanceStatusQuery,
  useAttendanceUpdateMutation,
  useMyProfileQuery,
} from "@/redux/apis/authApi";

const Sidebar = ({ collapsed, onExpandSidebar }) => {
  const [manageOpen, setManageOpen] = useState(false);
  const { canView, loginAs, ready } = usePermissions();
  console.log(loginAs, "loginAs");
  const { data: profileResponse } = useMyProfileQuery(undefined, {
    skip: !ready,
  });
  const followUpsCount = Number(
    profileResponse?.data?.followups_count ??
      profileResponse?.data?.followups?.total ??
      0,
  );

  const [isCheckin, setIsCheckin] = useState(null);
  const [attendanceUpdate, { isLoading: isStatusUpdating }] =
    useAttendanceUpdateMutation();
  const { data } = useAttendanceStatusQuery();
  const canAccessMonthlyTarget = ["sales manager", "sales executive"].includes(
    String(loginAs || "")
      .trim()
      .toLowerCase(),
  );
  const canSeeMonthlyTarget = ready && canAccessMonthlyTarget;
  const { data: monthlyTargetResponse } = useMonthlyTargetQuery(undefined, {
    skip: collapsed || !canSeeMonthlyTarget,
  });

  const router = useRouter();
  const currentPath = router.asPath.split(/[?#]/)[0];
  const handleManageMouseEnter = () => {
    setManageOpen(true);
  };

  const handleManageMouseLeave = () => {
    setManageOpen(false);
  };

  const handleManageFocus = () => {
    setManageOpen(true);
  };

  const handleManageBlur = (event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) {
      setManageOpen(false);
    }
  };

  const target = monthlyTargetResponse?.data;
  const rawProgress = Number(target?.progress ?? target?.percent ?? 0);
  const progress = Number.isFinite(rawProgress)
    ? Math.min(100, Math.max(0, rawProgress))
    : 0;
  const currencySymbol = target?.currency_symbol || "₹";
  const achievedValue =
    target?.achieved_amount ??
    target?.achieved ??
    target?.amount ??
    target?.achieved_value;
  const targetValue =
    target?.target_amount ??
    target?.target ??
    target?.target_value ??
    target?.monthly_target ??
    target?.revenue_target;
  const remainingValue =
    target?.remaining_amount ??
    target?.remaining ??
    target?.remaining_value ??
    (achievedValue != null && targetValue != null
      ? Math.max(0, Number(targetValue) - Number(achievedValue))
      : null);
  const formatTargetAmount = (value) => {
    if (value == null || value === "") return "—";
    const numericValue = Number(value);
    if (Number.isFinite(numericValue)) {
      return `${currencySymbol}${numericValue.toLocaleString("en-IN", {
        maximumFractionDigits: 2,
      })}`;
    }
    return `${currencySymbol}${String(value)}`;
  };
  const amountLabel = target?.amount_label || formatTargetAmount(achievedValue);
  const targetLabel = target?.target_label || formatTargetAmount(targetValue);
  const remainingLabel =
    target?.remaining_label || formatTargetAmount(remainingValue);
  const rawPeriodLabel = target?.period_label || target?.period || "";
  const periodLabel = String(rawPeriodLabel)
    .trim()
    .replace(/^[\s([{]+|[\s)\]}]+$/g, "");
  const titleLabel = target?.title || "Monthly Target";
  const isRouteActive = (url) => {
    return currentPath === url || currentPath.startsWith(`${url}/`);
  };
  const visibleSections = SIDEBAR_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) =>
      item.children
        ? item.children.some((child) => ready && canView(child.moduleKey))
        : canView(item.moduleKey),
    ),
  })).filter((section) => section.items.length);

  useEffect(() => {
    if (!data?.data?.can_check_in) {
      setIsCheckin(true);
    } else {
      setIsCheckin(false);
    }
  }, [!data?.data?.can_check_in]);
  const handleCheckin = async () => {
    try {
      const res = await attendanceUpdate({
        body: {
          action: isCheckin ? "check_out" : "check_in",
          source: "web",
        },
      }).unwrap();

      if (res?.success) {
        showToast(res?.message, "success");
      } else {
        showToast(res?.message, "error");
      }
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <aside
      id="main-sidebar"
      className={`${styles.sidebar} ${collapsed ? styles.collapsed : ""}`}
      aria-label="Main navigation"
    >
      <nav className={styles.navigation}>
        <div className={styles.attendanceControl}>
          <span
            className={`${styles.attendanceStatus} ${styles.navLabel} ${
              isCheckin ? styles.attendanceStatusActive : ""
            }`}
            aria-live="polite"
          >
            {isStatusUpdating
              ? "Updating..."
              : isCheckin === null
                ? "Loading..."
                : isCheckin
                  ? "Toggle to Check Out"
                  : "Toggle to Check In"}
          </span>
          <label className={styles.switch}>
            <input
              type="checkbox"
              checked={Boolean(isCheckin)}
              onChange={handleCheckin}
              aria-label={`Check ${isCheckin ? "out" : "in"}`}
              disabled={isCheckin === null || isStatusUpdating}
            />
            <span className={`${styles.slider} ${styles.round}`}></span>
          </label>
        </div>
        {visibleSections.map((section) => (
          <React.Fragment key={section?.key}>
            <span
              className={`${styles.sectionLabel} ${
                section.key !== "menu" ? styles.settingsLabel : ""
              }`}
            >
              {section?.name}
            </span>

            {section.items.map((item) => {
              const Icon = item.icon;

              if (item.children) {
                const visibleChildren = item.children.filter(
                  (child) => ready && canView(child.moduleKey),
                );

                if (!visibleChildren.length) return null;

                return (
                  <div
                    key={item?.key}
                    className={styles.manageWrapper}
                    onMouseEnter={handleManageMouseEnter}
                    onMouseLeave={handleManageMouseLeave}
                    onFocus={handleManageFocus}
                    onBlur={handleManageBlur}
                  >
                    <button
                      className={`${styles.navItem} ${styles.manage} ${
                        styles.manageButton
                      }`}
                      type="button"
                      aria-label={item.name}
                      aria-expanded={manageOpen}
                      aria-controls="manage-submenu"
                      title={collapsed ? item.name : undefined}
                    >
                      <span className={styles.navIcon}>
                        <Icon aria-hidden="true" />
                      </span>

                      <span className={styles.navLabel}>{item?.name}</span>

                      <FiChevronDown
                        className={`${styles.chevron} ${
                          manageOpen ? styles.chevronOpen : ""
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    <div
                      id="manage-submenu"
                      className={`${styles.subnav} ${
                        manageOpen ? styles.subnavOpen : ""
                      }`}
                      aria-hidden={!manageOpen}
                      inert={!manageOpen}
                    >
                      {visibleChildren.map((child) => {
                        const childActive = isRouteActive(child.url);

                        return (
                          <Link
                            key={child?.key}
                            href={child?.url}
                            aria-current={childActive ? "page" : undefined}
                            tabIndex={manageOpen ? 0 : -1}
                            className={childActive ? styles.subnavActive : ""}
                          >
                            {child?.name}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              }

              if (!canView(item.moduleKey)) return null;

              const active =
                isRouteActive(item.url) ||
                (item.key === "dashboard" && currentPath === "/");

              return (
                <Link
                  key={item.key}
                  className={`${styles.navItem} ${active ? styles.active : ""}`}
                  href={item.url}
                  aria-label={item.name}
                  aria-current={active ? "page" : undefined}
                  title={collapsed ? item.name : undefined}
                >
                  <span className={styles.navIcon}>
                    <Icon aria-hidden="true" />
                  </span>

                  <span className={styles.navLabel}>{item.name}</span>
                  {item.key === "follow-up" && followUpsCount > 0 && (
                    <span className={styles.navCount} aria-hidden="true">
                      {followUpsCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </React.Fragment>
        ))}
      </nav>
      <div className={styles.footer}>
        <Link
          className={styles.chat}
          href={SIDEBAR_CHAT.url}
          aria-label={SIDEBAR_CHAT.name}
          title={collapsed ? SIDEBAR_CHAT.name : undefined}
        >
          <span className={styles.navIcon}>
            <FiMessageSquare aria-hidden="true" />
          </span>

          <span className={styles.navLabel}>{SIDEBAR_CHAT.name}</span>
        </Link>
        {!collapsed && canSeeMonthlyTarget && (
          <div className={styles.monthlyTarget} aria-label="Monthly target">
            <div className={styles.monthlyTargetHeading}>
              <span className={styles.monthlyTargetTitle}>{titleLabel}</span>
              {periodLabel && (
                <span className={styles.monthlyTargetPeriod}>
                  ({periodLabel})
                </span>
              )}
            </div>
            <div className={styles.monthlyTargetAchieved}>
              <span>Achieved</span>
              <strong>{amountLabel}</strong>
            </div>
            <div className={styles.monthlyTargetSummary}>
              <div>
                <span>Target</span>
                <strong>{targetLabel}</strong>
              </div>
              <div>
                <span>Remaining</span>
                <strong>{remainingLabel}</strong>
              </div>
            </div>
            <div
              className={styles.monthlyTargetProgress}
              role="progressbar"
              aria-label={`${progress}% of monthly target`}
              aria-valuemin="0"
              aria-valuemax="100"
              aria-valuenow={progress}
              style={{
                "--progress": `${progress}%`,
                "--achieved-width": `${progress * 0.94}%`,
              }}
            >
              <div className={styles.monthlyTargetProgressFill} />
              <span className={styles.monthlyTargetProgressMarker} />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

export default Sidebar;
