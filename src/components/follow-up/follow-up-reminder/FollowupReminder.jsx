import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/router";
import { FaBell } from "react-icons/fa";

import { useGetFollowUpsQuery } from "@/redux/apis/followUpApi";
import usePermissions from "@/custom-hooks/permissions/usePermissions";

import styles from "./FollowupReminder.module.css";

const CHECK_INTERVAL = 30000;
const REPEAT_INTERVAL = 5 * 60 * 1000;
const REMINDER_BEFORE_MINUTES = 15;

const POPUP_SNOOZE_KEY = "followup_reminder_popup_snoozed_until";

const getStorageKey = (item, date) => {
  return `followup_reminder_${item.id}_${date.getTime()}`;
};

// Extract follow-up arrays from common API response structures.
const extractFollowups = (response) => {
  if (!response) return [];

  const candidates = [
    response,
    response.data,
    response.data?.data,
    response.data?.items,
    response.data?.followups,
    response.data?.results,
    response.items,
    response.followups,
    response.results,
  ];

  return candidates.find((value) => Array.isArray(value)) || [];
};

// Parse dates like: 15 Dec 2026 11:03 AM.
const parseFollowupDate = (value) => {
  if (!value) return null;

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const dateString = String(value).trim();

  const match = dateString.match(
    /^(\d{1,2})\s+([A-Za-z]{3,})\s+(\d{4})\s+(\d{1,2}):(\d{2})\s*(AM|PM)$/i,
  );

  if (!match) {
    const fallbackDate = new Date(dateString);

    return Number.isNaN(fallbackDate.getTime()) ? null : fallbackDate;
  }

  const [, day, monthName, year, hour, minute, meridiem] = match;

  const months = {
    jan: 0,
    feb: 1,
    mar: 2,
    apr: 3,
    may: 4,
    jun: 5,
    jul: 6,
    aug: 7,
    sep: 8,
    oct: 9,
    nov: 10,
    dec: 11,
  };

  const month = months[monthName.slice(0, 3).toLowerCase()];

  if (month === undefined) return null;

  let hours = Number(hour);

  if (meridiem.toUpperCase() === "PM" && hours !== 12) {
    hours += 12;
  }

  if (meridiem.toUpperCase() === "AM" && hours === 12) {
    hours = 0;
  }

  const parsedDate = new Date(
    Number(year),
    month,
    Number(day),
    hours,
    Number(minute),
    0,
    0,
  );

  // Reject invalid calendar dates.
  if (
    parsedDate.getFullYear() !== Number(year) ||
    parsedDate.getMonth() !== month ||
    parsedDate.getDate() !== Number(day)
  ) {
    return null;
  }

  return Number.isNaN(parsedDate.getTime()) ? null : parsedDate;
};

const getMeetingLink = (item) => {
  return (
    item.meeting_link ||
    item.meeting_url ||
    item.meeting_link_url ||
    item.meetingLink ||
    item.meeting_url_link ||
    ""
  );
};

const FollowupReminder = () => {
  const router = useRouter();

  const { canView } = usePermissions();
  const canSeeFollowUps = canView("follow_ups");

  // 1. Fetch overdue follow-ups.
  const { data: overdueData, isSuccess: overdueSuccess } = useGetFollowUpsQuery(
    {
      filter: "overdue",
      page: 1,
      items_per_page: 100,
    },
    {
      skip: !canSeeFollowUps,
      pollingInterval: CHECK_INTERVAL,
    },
  );

  // 2. Fetch today's follow-ups.
  const { data: todayData, isSuccess: todaySuccess } = useGetFollowUpsQuery(
    {
      filter: "today",
      page: 1,
      items_per_page: 100,
    },
    {
      skip: !canSeeFollowUps,
      pollingInterval: CHECK_INTERVAL,
    },
  );

  // 3. Fetch upcoming follow-ups.
  const { data: upcomingData, isSuccess: upcomingSuccess } =
    useGetFollowUpsQuery(
      {
        filter: "upcoming",
        page: 1,
        items_per_page: 100,
      },
      {
        skip: !canSeeFollowUps,
        pollingInterval: CHECK_INTERVAL,
      },
    );

  const [reminders, setReminders] = useState([]);

  // Combine all three API responses and remove duplicate IDs.
  const followups = useMemo(() => {
    const allFollowups = [
      ...extractFollowups(overdueData),
      ...extractFollowups(todayData),
      ...extractFollowups(upcomingData),
    ];

    const uniqueFollowups = new Map();

    allFollowups.forEach((item) => {
      if (item?.id !== undefined && item?.id !== null) {
        uniqueFollowups.set(String(item.id), item);
      }
    });

    return Array.from(uniqueFollowups.values());
  }, [overdueData, todayData, upcomingData]);

  // Check reminders only after all three API requests succeed.
  useEffect(() => {
    if (!canSeeFollowUps) {
      setReminders([]);
      return;
    }

    // Wait for all three initial API responses.
    if (!overdueSuccess || !todaySuccess || !upcomingSuccess) {
      return;
    }

    const checkReminders = () => {
      // Do not open another popup while one is already visible.
      if (reminders.length > 0) return;

      // Check whether the entire popup was snoozed using X.
      const snoozedUntil = Number(
        sessionStorage.getItem(POPUP_SNOOZE_KEY) || 0,
      );

      if (Date.now() < snoozedUntil) {
        return;
      }

      const now = new Date();

      const eligibleReminders = followups
        .map((item) => {
          const parsedDate = parseFollowupDate(item.follow_up_date);

          if (!parsedDate) return null;

          const reminderKey = getStorageKey(item, parsedDate);

          // Reminder starts 15 minutes before the scheduled time.
          // Overdue follow-ups are eligible immediately.
          const reminderTime =
            parsedDate.getTime() - REMINDER_BEFORE_MINUTES * 60 * 1000;

          if (now.getTime() < reminderTime) {
            return null;
          }

          // Do not show individually ignored follow-ups.
          if (sessionStorage.getItem(`${reminderKey}_ignored`)) {
            return null;
          }

          // Do not repeat an individual reminder within 5 minutes.
          const lastShown = Number(
            sessionStorage.getItem(`${reminderKey}_last_shown`) || 0,
          );

          if (lastShown && now.getTime() - lastShown < REPEAT_INTERVAL) {
            return null;
          }

          return {
            ...item,
            parsedDate,
            reminderKey,
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.parsedDate - b.parsedDate);

      if (eligibleReminders.length === 0) {
        return;
      }

      // Mark every follow-up in this popup as shown.
      eligibleReminders.forEach((item) => {
        sessionStorage.setItem(
          `${item.reminderKey}_last_shown`,
          String(now.getTime()),
        );
      });

      // Display all eligible follow-ups in ONE popup.
      setReminders(eligibleReminders);
    };

    checkReminders();

    const interval = setInterval(checkReminders, CHECK_INTERVAL);

    return () => clearInterval(interval);
  }, [
    followups,
    canSeeFollowUps,
    reminders.length,
    overdueSuccess,
    todaySuccess,
    upcomingSuccess,
  ]);

  // Ignore only the selected follow-up.
  const handleIgnore = (item) => {
    sessionStorage.setItem(`${item.reminderKey}_ignored`, "true");

    setReminders((previous) =>
      previous.filter((reminder) => reminder.reminderKey !== item.reminderKey),
    );
  };

  // Open selected follow-up details.
  const handleView = (item) => {
    sessionStorage.setItem(`${item.reminderKey}_ignored`, "true");

    setReminders((previous) =>
      previous.filter((reminder) => reminder.reminderKey !== item.reminderKey),
    );

    router.push(
      `/follow-up/follow-up-details?id=${encodeURIComponent(item.id)}`,
    );
  };

  // Join meeting in a new tab.
  const handleJoinMeeting = (item) => {
    const meetingLink = getMeetingLink(item);

    if (!meetingLink) return;

    window.open(meetingLink, "_blank", "noopener,noreferrer");
  };

  // Close the entire popup and snooze all reminders for 5 minutes.
  const handleClose = () => {
    sessionStorage.setItem(
      POPUP_SNOOZE_KEY,
      String(Date.now() + REPEAT_INTERVAL),
    );

    setReminders([]);
  };

  if (!canSeeFollowUps || reminders.length === 0) {
    return null;
  }

  return (
    <div className={styles.overlay}>
      <div
        className={styles.popup}
        role="dialog"
        aria-modal="true"
        aria-labelledby="followup-reminder-title"
      >
        <button
          type="button"
          className={styles.closeButton}
          onClick={handleClose}
          aria-label="Close reminders"
        >
          &times;
        </button>

        <div className={styles.header}>
          <div className={styles.iconWrapper}>
            <FaBell />
          </div>

          <div className={styles.headerContent}>
            <h3 id="followup-reminder-title">Follow-up Reminders</h3>

            <p className={styles.subtitle}>
              You have {reminders.length} follow-up
              {reminders.length > 1 ? "s" : ""} to attend.
            </p>
          </div>
        </div>

        <div className={styles.reminderList}>
          {reminders.map((item) => {
            const isOverdue = item.parsedDate.getTime() < Date.now();

            const minutesRemaining = Math.max(
              1,
              Math.ceil((item.parsedDate.getTime() - Date.now()) / 60000),
            );

            const meetingLink = getMeetingLink(item);

            const followupType = (
              item.follow_up_type_label ||
              item.follow_up_type ||
              "Follow-up"
            ).toLowerCase();

            const isMeeting = followupType.includes("meeting");

            return (
              <div className={styles.reminderCard} key={item.reminderKey}>
                <div className={styles.cardTop}>
                  <strong className={styles.companyName}>
                    {item.company_name || item.name || "Follow-up"}
                  </strong>

                  <div className={styles.badges}>
                    <span
                      className={
                        isOverdue ? styles.overdueBadge : styles.upcomingBadge
                      }
                    >
                      {isOverdue ? "Overdue" : `In ${minutesRemaining} min`}
                    </span>

                    <span
                      className={
                        isMeeting ? styles.meetingBadge : styles.callBadge
                      }
                    >
                      {item.follow_up_type_label ||
                        item.follow_up_type ||
                        "Follow-up"}
                    </span>
                  </div>
                </div>

                <p className={styles.dateText}>
                  {item.follow_up_label || item.follow_up_date}

                  {item.employee_name || item.employee
                    ? ` · ${item.employee_name || item.employee}`
                    : ""}
                </p>

                {item.follow_up_note && (
                  <p className={styles.note}>{item.follow_up_note}</p>
                )}

                <div className={styles.cardActions}>
                  <button
                    type="button"
                    className={styles.ignoreButton}
                    onClick={() => handleIgnore(item)}
                  >
                    Ignore
                  </button>

                  {meetingLink && (
                    <button
                      type="button"
                      className={styles.joinButton}
                      onClick={() => handleJoinMeeting(item)}
                    >
                      <i className="fa fa-video-camera" />
                      <span>Join meeting</span>
                    </button>
                  )}

                  <button
                    type="button"
                    className={styles.openButton}
                    onClick={() => handleView(item)}
                  >
                    <i className="fa fa-eye" />
                    <span>Open</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <p className={styles.footerNote}>
          Close this reminder to snooze all follow-ups for 5 minutes. Ignored
          follow-ups will not appear again during this session.
        </p>
      </div>
    </div>
  );
};

export default FollowupReminder;
