"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import styles from "@/components/follow-up/follow-up-details/FollowUpDetails.module.css";
import {
  IoArrowBack,
  IoCalendarClearOutline,
  IoCallOutline,
} from "react-icons/io5";
import { useRouter } from "next/router";
import {
  useAddFollowUpMutation,
  useFollowUpDetailQuery,
  useGetShareMeetingOptionsQuery,
  useShareMeetingMutation,
} from "@/redux/apis/followUpApi";
import { useToast } from "@/custom-hooks/toast/ToastProvider";
import usePermissions from "@/custom-hooks/permissions/usePermissions";
import { FiLink } from "react-icons/fi";
import { IoCopyOutline } from "react-icons/io5";
import CustomPopup from "@/common-components/custom-popup/CustomPopup";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const statuses = [
  "New",
  "Contacted",
  "Qualified",
  "Negotiation",
  "Quote Send",
  "Won",
  "Lost",
  "Nurturing",
];

const formatDate = (value) => {
  if (!value) return "No date";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const FollowUpDetails = () => {
  const router = useRouter();
  const { canView, canAdd } = usePermissions();
  const canSeeFollowUps = canView("follow_ups");
  const canAddFollowUp = canAdd("follow_ups");
  const canViewLead =
    canView("leads") || canView("jd_leads") || canView("exhibition_leads");

  const id = router.isReady
    ? Array.isArray(router.query.id)
      ? router.query.id[0]
      : router.query.id
    : undefined;

  const { data, isLoading, isError, error, refetch } = useFollowUpDetailQuery(
    { id },
    { skip: !router.isReady || !id || !canSeeFollowUps },
  );

  const detail = data?.data || {};
  const lead = detail?.lead || {};

  const employees = Array.isArray(detail?.assignees) ? detail.assignees : [];

  const followUpHistory = Array.isArray(detail?.history) ? detail.history : [];
  const { showToast } = useToast();
  const {
    data: shareOptionsResponse,
    isFetching: isLoadingShareOptions,
    isError: isShareOptionsError,
    error: shareOptionsError,
    refetch: refetchShareOptions,
  } = useGetShareMeetingOptionsQuery(
    { leadId: lead?.id },
    { skip: !lead?.id || !canSeeFollowUps },
  );
  const [shareMeeting, { isLoading: isSharingMeeting }] =
    useShareMeetingMutation();

  const [leadStatus, setLeadStatus] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [followUpType, setFollowUpType] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [followUpDate, setFollowUpDate] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [isSharePopupOpen, setIsSharePopupOpen] = useState(false);
  const [shareRecipients, setShareRecipients] = useState([]);
  const [recipientInput, setRecipientInput] = useState("");
  const [shareMeetingLink, setShareMeetingLink] = useState("");

  const shareOptions = shareOptionsResponse?.data || {};
  const meetingHistoryItem = followUpHistory.find((item) => item?.meeting_link);
  const displayedMeetingLink =
    shareOptions.meeting_link || meetingHistoryItem?.meeting_link || "";
  const primaryEmail = shareOptions.primary_email || lead.email || "";
  const meetingSuggestions = (
    Array.isArray(shareOptions.suggestions) ? shareOptions.suggestions : []
  )
    .filter((suggestion) => {
      const search = recipientInput.trim().toLowerCase();
      const email = String(suggestion?.email || "").toLowerCase();
      const name = String(suggestion?.name || "").toLowerCase();
      const excludedEmails = [primaryEmail, ...shareRecipients].map((item) =>
        String(item).toLowerCase(),
      );

      return (
        search &&
        email &&
        !excludedEmails.includes(email) &&
        (email.includes(search) || name.includes(search))
      );
    })
    .slice(0, 5);

  useEffect(() => {
    if (data?.data?.lead) {
      setLeadStatus(data.data.lead.lead_status || "");
      setAssignedTo(data.data.lead.assigned_to || "");
    }
  }, [data]);

  const [addFollowup, { isLoading: isAddingFollowup }] =
    useAddFollowUpMutation();

  const openSharePopup = () => {
    setShareRecipients([]);
    setRecipientInput("");
    setShareMeetingLink(displayedMeetingLink);
    setIsSharePopupOpen(true);
  };

  const addShareRecipient = (value) => {
    const email = String(value || "").trim();

    if (!EMAIL_RE.test(email)) {
      showToast("Please enter a valid email address.", "error");
      return false;
    }

    const existing = [primaryEmail, ...shareRecipients].map((item) =>
      String(item).toLowerCase(),
    );

    if (!existing.includes(email.toLowerCase())) {
      setShareRecipients((current) => [...current, email]);
    }
    setRecipientInput("");
    return true;
  };

  const handleRecipientKeyDown = (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    addShareRecipient(meetingSuggestions[0]?.email || recipientInput);
  };

  const handleCopyMeetingLink = async () => {
    try {
      await navigator.clipboard.writeText(shareMeetingLink);
      showToast("Meeting link copied.", "success");
    } catch {
      showToast("Unable to copy the meeting link.", "error");
    }
  };

  const handleShareMeeting = async () => {
    let recipients = shareRecipients;
    if (recipientInput.trim()) {
      if (!EMAIL_RE.test(recipientInput.trim())) {
        showToast("Please enter a valid email address.", "error");
        return;
      }
      recipients = [...recipients, recipientInput.trim()];
    }

    recipients = [
      ...new Map(
        recipients.map((email) => [email.toLowerCase(), email]),
      ).values(),
    ].filter((email) => email.toLowerCase() !== primaryEmail.toLowerCase());

    if (!shareMeetingLink.trim()) {
      showToast("A meeting link is required.", "error");
      return;
    }

    try {
      const response = await shareMeeting({
        leadId: lead.id,
        body: {
          emails: recipients,
          meeting_link: shareMeetingLink.trim(),
        },
      }).unwrap();

      if (response?.success === false || response?.status === false) {
        showToast(
          response?.message || "Unable to share the meeting link.",
          "error",
        );
        return;
      }

      showToast(
        response?.message || "Meeting link shared successfully.",
        "success",
      );
      setIsSharePopupOpen(false);
      setRecipientInput("");
      await refetchShareOptions();
      await refetch();
    } catch (shareError) {
      showToast(
        shareError?.data?.message || "Unable to share the meeting link.",
        "error",
      );
    }
  };

  const handleAddFollowup = async (e) => {
    e.preventDefault();
    if (!canAddFollowUp) return;

    try {
      const body = {
        lead_status: leadStatus,
        assigned_to: assignedTo,
        follow_up_type: followUpType,
        meeting_link: followUpType === "meeting" ? meetingLink : null,
        follow_up_date: followUpDate
          ? `${followUpDate.replace("T", " ")}:00`
          : null,
        follow_up_note: followUpNote.trim(),
      };

      const response = await addFollowup({
        id,
        body,
      }).unwrap();

      if (response?.status === false) {
        showToast(response?.message || "Failed to add follow-up.", "error");
        return;
      }

      showToast(
        response?.message || "Follow-up added successfully.",
        "success",
      );

      setFollowUpDate("");
      setFollowUpNote("");
      setFollowUpType("");
      setMeetingLink("");

      await refetch();
    } catch (error) {
      showToast(
        error?.data?.message ||
          "Something went wrong while adding the follow-up.",
        "error",
      );
    }
  };

  if (!canSeeFollowUps) return null;

  if (!router.isReady || isLoading) {
    return (
      <main className="content">
        <div className="text-center py-5">Loading follow-up details...</div>
      </main>
    );
  }

  if (!id) {
    return (
      <main className="content">
        <div className="text-center py-5">Follow-up ID not found.</div>
      </main>
    );
  }

  if (isError) {
    return (
      <main className="content">
        <div className="text-center py-5">
          <p>{error?.data?.message || "Unable to load follow-up details."}</p>

          <button type="button" onClick={refetch}>
            Try Again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="content">
      <div className="page-header">
        <div>
          <div className="breadcrumb welcome-text">
            <p>
              <Link href="/dashboard">Dashboard</Link>
              <span>/</span>
              <Link href="/follow-up">Follow-Ups</Link>
            </p>
          </div>

          <h2>Follow-Up Detail - {id}</h2>
        </div>

        <div className="back">
          <button
            type="button"
            onClick={() => router.back()}
            className="back-btn"
          >
            <IoArrowBack />
            <span>Back</span>
          </button>
        </div>
      </div>

      <div
        className={styles.followupDetail}
        style={canAddFollowUp ? undefined : { gridTemplateColumns: "1fr" }}
      >
        {/* Follow-Up Details and History */}
        <section className="common-table-section">
          <div className="common-table-card p-16">
            <div className={styles.cardHeader}>
              <h3>{lead.company_name || "-"}</h3>

              {lead?.id && canViewLead && (
                <button
                  type="button"
                  onClick={() => router.push(`/leads/leads-details/${lead.id}`)}
                  className={styles.addCreditBtn}
                >
                  View Lead
                </button>
              )}
            </div>

            <div className={styles.followupLeadMeta}>
              <p>
                {lead.name || "-"}
                {lead.designation ? ` — ${lead.designation}` : ""}
              </p>

              <p>
                {lead.email || "-"} · {lead.mobile || "-"}
              </p>

              <p>
                Status: <strong>{lead.lead_status || "-"}</strong>
                {" · "}
                Assigned: <strong>{lead.assigned_to || "-"}</strong>
              </p>
            </div>

            {displayedMeetingLink && (
              <div className={styles.meetingCard}>
                <div className={styles.meetingCardContent}>
                  <div className={styles.meetingHeading}>
                    <span>MEETING LINK</span>
                    <span
                      className={
                        shareOptions.meeting_shared
                          ? styles.meetingShared
                          : styles.meetingNotShared
                      }
                    >
                      {shareOptions.meeting_shared
                        ? "Shared"
                        : isLoadingShareOptions
                          ? "Checking"
                          : "Not shared"}
                    </span>
                  </div>
                  <Link
                    className={styles.meetingUrl}
                    href={displayedMeetingLink || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {displayedMeetingLink}
                  </Link>
                  {shareOptions.meeting_shared && (
                    <p className={styles.meetingSharedDetails}>
                      {shareOptions.meeting_shared_at
                        ? `Shared on ${shareOptions.meeting_shared_at}`
                        : "Meeting link shared"}
                      {Array.isArray(shareOptions.meeting_shared_emails) &&
                        ` · ${shareOptions.meeting_shared_emails.length} recipient${shareOptions.meeting_shared_emails.length === 1 ? "" : "s"}`}
                    </p>
                  )}
                </div>
                {Array.isArray(shareOptions.meeting_shared_emails) &&
                  shareOptions.meeting_shared_emails.length > 0 && (
                    <div className={styles.meetingRecipients}>
                      {shareOptions.meeting_shared_emails.map((email) => (
                        <span key={email}>{email}</span>
                      ))}
                    </div>
                  )}
                <button
                  type="button"
                  className={styles.shareAgainButton}
                  onClick={openSharePopup}
                >
                  {shareOptions.meeting_shared ? "Share again" : "Share"}
                </button>
              </div>
            )}

            <div className={styles.cardHeader} style={{ marginTop: 18 }}>
              <h3>Follow-Up History ({followUpHistory.length})</h3>
            </div>

            <div className={styles.followupLog}>
              {followUpHistory.length > 0 ? (
                followUpHistory.map((item, index) => (
                  <div
                    className={styles.followupLogItem}
                    key={item.id ?? index}
                  >
                    <div className={styles.followupLogTop}>
                      <strong>
                        {formatDate(item.follow_up_date || item.date)}
                      </strong>

                      <span
                        className={`badge ${item.lead_status?.toLowerCase()}`}
                      >
                        {item.lead_status || item.status || "-"}
                      </span>
                    </div>
                    <div className="d-flex justify-content-start gap-2 align-items-center">
                      <p>
                        {item.assigned_to || item.assignedTo || "Unassigned"}
                      </p>
                      <div>
                        {item?.follow_up_type === "meeting" ? (
                          <span className={styles.callMeetLink}>
                            <IoCalendarClearOutline size={12} /> Meeting
                          </span>
                        ) : (
                          <span className={styles.callMeetLink}>
                            <IoCallOutline size={12} /> Call
                          </span>
                        )}
                      </div>
                    </div>

                    {/* {(item.follow_up_type || item.follow_up_type_label) && (
                      <p>
                        Follow-up type:{" "}
                        {item.follow_up_type_label ||
                          item.follow_up_type ||
                          "-"}
                      </p>
                    )}

                    {item.meeting_link && (
                      <p>
                        Meeting link:{" "}
                        <a
                          href={item.meeting_link}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {item.meeting_link}
                        </a>
                      </p>
                    )} */}

                    {(item.follow_up_note || item.note) && (
                      <p>{item.follow_up_note || item.note}</p>
                    )}

                    {item?.follow_up_type === "meeting" && (
                      <Link
                        href={item?.meeting_link || "#"}
                        className={styles.joinMeetingLink}
                      >
                        <FiLink /> Join Meeting
                      </Link>
                    )}

                    <small>
                      Added {formatDate(item.created_at || item.addedAt)}
                    </small>
                  </div>
                ))
              ) : (
                <p>No follow-up history found.</p>
              )}
            </div>
          </div>
        </section>

        {canAddFollowUp && (
          <section className="common-table-section">
            <div className="common-table-card p-16">
              <div className={styles.cardHeader}>
                <h3>Add Follow-Up</h3>
              </div>

              <form
                className="followup-form"
                noValidate
                onSubmit={handleAddFollowup}
              >
                <div className="form-group">
                  <label htmlFor="lead_status">
                    Lead Status <span>*</span>
                  </label>

                  <select
                    id="lead_status"
                    name="lead_status"
                    value={leadStatus}
                    onChange={(e) => setLeadStatus(e.target.value)}
                    required
                  >
                    <option value="">Select Status</option>

                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>

                {/* <div className="form-group">
                  <label htmlFor="assigned_to">Assigned To</label>

                  <select
                    id="assigned_to"
                    name="assigned_to"
                    value={assignedTo}
                    onChange={(e) => setAssignedTo(e.target.value)}
                  >
                    <option value="">Select Employee</option>

                    {employees.map((employee) => (
                      <option key={employee} value={employee}>
                        {employee}
                      </option>
                    ))}
                  </select>
                </div> */}

                <div className="form-group">
                  <label htmlFor="follow_up_type">Follow Up Type</label>
                  <select
                    id="follow_up_type"
                    name="follow_up_type"
                    value={followUpType}
                    onChange={(e) => {
                      const value = e.target.value;
                      setFollowUpType(value);
                      if (value !== "meeting") setMeetingLink("");
                    }}
                  >
                    <option value="">Select Follow Up Type</option>
                    <option value="call">Call</option>
                    <option value="meeting">Meeting</option>
                  </select>
                </div>

                {followUpType === "meeting" && (
                  <div className="form-group">
                    <label htmlFor="meeting_link">Meeting Link</label>
                    <input
                      id="meeting_link"
                      type="text"
                      name="meeting_link"
                      placeholder="Enter meeting link"
                      value={meetingLink}
                      onChange={(e) => setMeetingLink(e.target.value)}
                    />
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="follow_up_date">
                    Follow Up Date &amp; Time
                  </label>

                  <div className="date-input">
                    <input
                      id="follow_up_date"
                      type="datetime-local"
                      name="follow_up_date"
                      value={followUpDate}
                      onChange={(e) => setFollowUpDate(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="follow_up_note">Note</label>

                  <textarea
                    id="follow_up_note"
                    name="follow_up_note"
                    placeholder="What was discussed / next step"
                    value={followUpNote}
                    onChange={(e) => setFollowUpNote(e.target.value)}
                    style={{
                      border: "1px solid #e0e4e9",
                    }}
                  />
                </div>

                <div className={styles.submitWrap}>
                  <button
                    type="submit"
                    className={styles.submitBtn}
                    disabled={isAddingFollowup}
                    style={{
                      opacity: isAddingFollowup ? 0.6 : 1,
                      cursor: isAddingFollowup ? "not-allowed" : "pointer",
                    }}
                  >
                    {isAddingFollowup ? "Saving..." : "Save Follow-Up"}
                  </button>
                </div>
              </form>
            </div>
          </section>
        )}
      </div>

      <CustomPopup
        isOpen={isSharePopupOpen}
        onClose={() => setIsSharePopupOpen(false)}
        maxWidth="700px"
        className={styles.sharePopup}
      >
        <div className={styles.sharePopupContent}>
          <h2>Share Meeting Link</h2>
          <label className={styles.shareLinkLabel} htmlFor="share-meeting-link">
            Meeting link
          </label>
          <div className={styles.shareLinkRow}>
            <input
              id="share-meeting-link"
              type="url"
              value={shareMeetingLink}
              onChange={(event) => setShareMeetingLink(event.target.value)}
            />
            <button
              type="button"
              className={styles.copyLinkButton}
              onClick={handleCopyMeetingLink}
              disabled={!shareMeetingLink}
            >
              <IoCopyOutline />
              Copy link
            </button>
          </div>

          <div className={styles.shareToRow}>
            <span className={styles.shareToLabel}>To</span>
            <div className={styles.shareRecipientsField}>
              <div className={styles.shareRecipientChips}>
                {primaryEmail && (
                  <span
                    className={`${styles.shareRecipientChip} ${styles.shareRecipientLocked}`}
                    title="Lead email is always included"
                  >
                    <span className={styles.recipientAvatar}>
                      {primaryEmail.charAt(0).toUpperCase()}
                    </span>
                    {primaryEmail}
                  </span>
                )}
                {shareRecipients.map((email) => (
                  <span className={styles.shareRecipientChip} key={email}>
                    <span className={styles.recipientAvatar}>
                      {email.charAt(0).toUpperCase()}
                    </span>
                    {email}
                    <button
                      type="button"
                      aria-label={`Remove ${email}`}
                      onClick={() =>
                        setShareRecipients((current) =>
                          current.filter((item) => item !== email),
                        )
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
                <input
                  type="text"
                  value={recipientInput}
                  placeholder="Add email address"
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => setRecipientInput(event.target.value)}
                  onKeyDown={handleRecipientKeyDown}
                  aria-label="Add recipient email"
                />
              </div>
              {meetingSuggestions.length > 0 && (
                <div className={styles.meetingSuggestions}>
                  {meetingSuggestions.map((suggestion) => (
                    <button
                      type="button"
                      key={suggestion.email}
                      onClick={() => addShareRecipient(suggestion.email)}
                    >
                      <span className={styles.suggestionAvatar}>
                        {String(suggestion.name || suggestion.email)
                          .charAt(0)
                          .toUpperCase()}
                      </span>
                      <span className={styles.suggestionDetails}>
                        <strong>{suggestion.name || suggestion.email}</strong>
                        <small>
                          {[suggestion.meta, suggestion.email]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {isLoadingShareOptions && (
                <small className={styles.suggestionsLoading}>
                  Loading recipient suggestions…
                </small>
              )}
              {isShareOptionsError && (
                <small className={styles.suggestionsLoading} role="alert">
                  {shareOptionsError?.data?.message ||
                    "Recipient suggestions could not be loaded."}
                </small>
              )}
            </div>
          </div>

          <div className={styles.sharePopupFooter}>
            <button
              type="button"
              className={styles.cancelShareButton}
              onClick={() => setIsSharePopupOpen(false)}
              disabled={isSharingMeeting}
            >
              Cancel
            </button>
            <button
              type="button"
              className={styles.confirmShareButton}
              onClick={handleShareMeeting}
              disabled={isSharingMeeting || !shareMeetingLink.trim()}
            >
              {isSharingMeeting ? "Sharing..." : "Share meeting"}
            </button>
          </div>
        </div>
      </CustomPopup>
    </main>
  );
};

export default FollowUpDetails;
