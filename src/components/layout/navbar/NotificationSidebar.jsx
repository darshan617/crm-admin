import React, { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  FiBell,
  FiCalendar,
  FiCheck,
  FiChevronRight,
  FiClock,
  FiFileText,
  FiMessageSquare,
  FiUserPlus,
  FiX,
} from "react-icons/fi";
import { useRouter } from "next/router";
import styles from "./Navbar.module.css";
import { useToast } from "@/custom-hooks/toast/ToastProvider";
import {
  useNotificationQuery,
  useNotificationReadMutation,
} from "@/redux/apis/notificationApi";
import DiscountDecisionPopup from "@/components/discount-approval/discount-decision-popup/DiscountDecisionPopup";

const TABS = [
  { key: "all", label: "All" },
  { key: "unread", label: "Unread" },
  { key: "read", label: "Read" },
];

const TYPE_CONFIG = {
  discount_approval: {
    icon: FiFileText,
    tone: "amber",
    cta: "Review Quote",
  },
  discount_decision: {
    icon: FiFileText,
    tone: "sky",
    cta: "View Quote",
  },
  lead_assignment: {
    icon: FiUserPlus,
    tone: "violet",
    cta: "View Lead",
  },
  crm_message: {
    icon: FiMessageSquare,
    tone: "blue",
    cta: "Open Chat",
  },
  quotation_viewed: {
    icon: FiFileText,
    tone: "sky",
    cta: "View Quote",
  },
  follow_up: {
    icon: FiClock,
    tone: "rose",
    cta: "View Follow-up",
  },
  task_assigned: {
    icon: FiClock,
    tone: "green",
    cta: "View Task",
  },
  discovery_call: {
    icon: FiCalendar,
    tone: "violet",
    cta: "View Call",
  },
};

const DEFAULT_TYPE = {
  icon: FiBell,
  tone: "blue",
  cta: "View",
};

const pickTruthy = (item, keys) => {
  for (const key of keys) {
    if (item?.[key]) return item[key];
  }
  return null;
};

const isUnreadItem = (item, readIds = []) => {
  if (readIds.includes(item.id)) return false;
  if (item.is_read === true || item.read === true) return false;
  if (item.read_at) return false;
  return true;
};

const shortenTimeAgo = (value) => {
  if (!value) return "";
  return String(value)
    .replace(/\bminutes?\b/gi, "m")
    .replace(/\bhours?\b/gi, "h")
    .replace(/\bdays?\b/gi, "d")
    .replace(/\bweeks?\b/gi, "w")
    .replace(/\bmonths?\b/gi, "mo")
    .replace(/\byears?\b/gi, "y")
    .replace(/\s+ago$/i, " ago")
    .replace(/(\d+)\s+(m|h|d|w|mo|y)\s+ago/i, "$1$2 ago");
};

const extractMeta = (item) => {
  if (item.meta) return item.meta;

  const message = String(item.message || "");
  const quoteMatch = message.match(/\b([A-Z]{2,}\d+[A-Z0-9]*)\b/);
  const companyMatch = message.match(/^(.+?)\s+was\b/i);
  const requesterMatch = message.match(/^(.+?)\s+requested\b/i);

  const parts = [];
  if (requesterMatch?.[1]) parts.push(requesterMatch[1].trim());
  if (companyMatch?.[1] && item.type === "lead_assignment") {
    parts.push(companyMatch[1].trim());
  }
  if (quoteMatch?.[1]) parts.push(quoteMatch[1]);
  if (!parts.length && item.ref_type && item.ref_id) {
    parts.push(`${item.ref_type} · #${item.ref_id}`);
  }
  return parts.filter(Boolean).join(" · ");
};

const resolveNotificationPath = (item) => {
  // if (item.link) {
  //   try {
  //     const url = new URL(item.link, window.location.origin);
  //     let path = url.pathname || "";
  //     path = path.replace(/^\/crm(?=\/)/, "");

  //     const leadMatch = path.match(/\/leads\/(\d+)/i);
  //     if (leadMatch) return `/leads/leads-details/${leadMatch[1]}`;

  //     const quoteMatch = path.match(/\/quotations\/(\d+)/i);
  //     if (quoteMatch) return `/quotations/quotation-detail/${quoteMatch[1]}`;

  //     if (path.startsWith("/")) return path;
  //   } catch {
  //     if (String(item.link).startsWith("/")) return item.link;
  //   }
  // }

  if (item.module_key === "crm_deals" && item.ref_id) {
    return `/crm-deals/${item.ref_id}`;
  }
  if (item.module_key === "leads" && item.ref_id) {
    return `/leads/leads-details/${item.ref_id}`;
  }
  if (item.module_key === "quotation" && item.ref_id) {
    return `/quotations/quotation-detail/${item.ref_id}`;
  }
  if (
    item.module_key === "discount_approval" ||
    item?.module_key === "discount_status"
  ) {
    return "/discount-approval";
  }
  return null;
};

const NotificationSidebar = ({ userCookie }) => {
  const { showToast } = useToast();
  const router = useRouter();
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [readIds, setReadIds] = useState([]);
  const [mounted, setMounted] = useState(false);
  const [decision, setDecision] = useState(null);

  const { data: notificationResponse } = useNotificationQuery(undefined, {
    skip: !userCookie,
  });
  const [notificationReadMutation] = useNotificationReadMutation();

  const notificationData = notificationResponse?.data || {};

  const notifications = useMemo(() => {
    const items = Array.isArray(notificationData.notifications)
      ? notificationData.notifications
      : [];

    return items
      .filter(
        (item) =>
          !pickTruthy(item, ["is_dismissed", "dismissed", "dismissed_at"]),
      )
      .map((item) => {
        const typeKey = item.type || item.module_key || "default";
        const config = TYPE_CONFIG[typeKey] || DEFAULT_TYPE;
        const unread = isUnreadItem(item, readIds);

        return {
          ...item,
          typeKey,
          config,
          unread,
          timeLabel: shortenTimeAgo(item.time_ago) || item.time_ago || "",
          meta: extractMeta(item),
        };
      });
  }, [notificationData.notifications, readIds]);

  const counts = useMemo(() => {
    const unread = notifications.filter((n) => n.unread).length;
    const read = notifications.length - unread;
    return {
      all: notifications.length,
      unread,
      read,
    };
  }, [notifications]);

  const filteredNotifications = useMemo(() => {
    if (activeTab === "unread") return notifications.filter((n) => n.unread);
    if (activeTab === "read") return notifications.filter((n) => !n.unread);
    return notifications;
  }, [notifications, activeTab]);

  const badgeCount =
    notificationData.badge_count ??
    notificationData.notification_count ??
    counts.unread;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") setNotificationOpen(false);
    };

    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, []);

  useEffect(() => {
    if (notificationOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [notificationOpen]);

  const handleNotificationRead = async (ids) => {
    const list = Array.isArray(ids) ? ids : [ids];
    const body = { id: list.length === 1 ? list[0] : list };

    setReadIds((prev) => [...new Set([...prev, ...list])]);

    try {
      const res = await notificationReadMutation(body).unwrap();
      if (res?.message) showToast(res.message, "success");
      if (res?.success === false) {
        setReadIds((prev) => prev.filter((id) => !list.includes(id)));
      }
    } catch (error) {
      setReadIds((prev) => prev.filter((id) => !list.includes(id)));
      const msg = error?.data?.message;
      if (msg) showToast(msg, "error");
    }
  };

  const openNotification = (item) => {
    if (item.unread) handleNotificationRead(item.id);
    const path = resolveNotificationPath(item);
    setNotificationOpen(false);
    if (path) router.push(path);
  };

  const openDiscountDecision = (item, action, event) => {
    event.stopPropagation();
    if (item.unread) handleNotificationRead(item.id);
    setDecision({
      action,
      request: {
        id: item.ref_id,
        quotation_id: item.ref_id,
        quotation_no: extractMeta(item) || item.title,
      },
    });
  };

  const panel = (
    <>
      <div
        className={`${styles.notifOverlay} ${
          notificationOpen ? styles.notifOpen : ""
        }`}
        onClick={() => setNotificationOpen(false)}
      />

      <aside
        className={`${styles.notifSidebar} ${
          notificationOpen ? styles.notifOpen : ""
        }`}
        aria-hidden={!notificationOpen}
      >
        <div className={styles.notifHeader}>
          <div className={styles.notifHeaderMain}>
            <div className={styles.notifTitleRow}>
              <h3>{notificationData.title || "Notifications"}</h3>
              {counts?.unread > 0 && (
                <span className={styles.notifBadge}>{counts?.unread}</span>
              )}
            </div>
          </div>

          <button
            type="button"
            className={styles.notifClose}
            aria-label="Close notifications"
            onClick={() => setNotificationOpen(false)}
          >
            <FiX size={20} />
          </button>
        </div>

        <div className={styles.notifTabs} role="tablist">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.key}
              className={`${styles.notifTab} ${
                activeTab === tab.key ? styles.notifTabActive : ""
              }`}
              onClick={() => setActiveTab(tab.key)}
            >
              <span>{tab.label}</span>
              <span className={styles.notifTabCount}>{counts[tab.key]}</span>
            </button>
          ))}
        </div>

        <div className={styles.notifBody}>
          {filteredNotifications.length === 0 ? (
            <p className={styles.notifEmpty}>No notifications</p>
          ) : (
            filteredNotifications.map((item) => {
              const Icon = item.config.icon;
              const showDecisionActions = item.typeKey === "discount_approval";

              return (
                <article
                  key={item.id}
                  className={`${styles.notifCard} ${
                    item.unread ? styles.notifCardUnread : ""
                  }`}
                >
                  <div className={styles.notifCardTop}>
                    <span
                      className={`${styles.notifIcon} ${
                        styles[`notifIcon_${item.config.tone}`] || ""
                      }`}
                      aria-hidden
                    >
                      <Icon size={18} />
                    </span>

                    <div className={styles.notifCardContent}>
                      <div className={styles.notifCardHeading}>
                        <h4>{item.title || "-"}</h4>
                        <div className={styles.notifCardMetaRight}>
                          {item.timeLabel && (
                            <time dateTime={item.created_at || undefined}>
                              {item.timeLabel}
                            </time>
                          )}
                          {item.unread && (
                            <span
                              className={styles.sideDot}
                              aria-label="Unread"
                            />
                          )}
                        </div>
                      </div>

                      {item.message && (
                        <p className={styles.notifCardMessage}>
                          {item.message}
                        </p>
                      )}

                      {item.meta && (
                        <div className={styles.notifRefBar}>{item.meta}</div>
                      )}

                      <div className={styles.notifCardActions}>
                        <button
                          type="button"
                          className={styles.notifCta}
                          onClick={() => openNotification(item)}
                        >
                          {item.config.cta}
                          <FiChevronRight size={14} />
                        </button>

                        {/* {showDecisionActions && (
                          <div className={styles.notifDecisionBtns}>
                            <button
                              type="button"
                              className={styles.notifApprove}
                              onClick={(e) =>
                                openDiscountDecision(item, "approve", e)
                              }
                            >
                              <FiCheck size={14} />
                              Approve
                            </button>
                            <button
                              type="button"
                              className={styles.notifReject}
                              onClick={(e) =>
                                openDiscountDecision(item, "reject", e)
                              }
                            >
                              <FiX size={14} />
                              Reject
                            </button>
                          </div>
                        )} */}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </aside>

      <DiscountDecisionPopup
        isOpen={Boolean(decision)}
        action={decision?.action}
        request={decision?.request}
        onClose={() => setDecision(null)}
      />
    </>
  );

  return (
    <>
      <button
        className={styles.notification}
        type="button"
        aria-label="Notifications"
        title="Notifications"
        onClick={() => setNotificationOpen(true)}
      >
        <FiBell />
        {counts.unread > 0 && (
          <span className={styles.notificationDot}>{counts.unread}</span>
        )}
      </button>

      {mounted ? createPortal(panel, document.body) : null}
    </>
  );
};

export default NotificationSidebar;
