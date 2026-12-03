import { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/router";
import {
  FiArrowLeft,
  FiBell,
  FiMonitor,
  FiShield,
  FiSmartphone,
  FiUser,
  FiSliders,
} from "react-icons/fi";
import { CiExport } from "react-icons/ci";
import Layout from "@/components/layout/Layout";
import Pagination, {
  usePageQuery,
} from "@/common-components/pagination/Pagination";
import usePermissions from "@/custom-hooks/permissions/usePermissions";
import {
  useDownloadEmployeeAttendanceDetailMutation,
  useGetEmployeeAttendanceDetailQuery,
} from "@/redux/apis/employeeApi";
import pageStyles from "@/pages/manage/employee/EmployeePage.module.css";
import styles from "./UserLoginInfo.module.css";
import { useToast } from "@/custom-hooks/toast/ToastProvider";

const sidePanelItems = [
  {
    label: "Employee",
    icon: FiUser,
    href: "/manage/employee",
    moduleKey: "employees",
  },
  {
    label: "Employee Permissions",
    icon: FiShield,
    href: "/manage/employee-permission",
    moduleKey: "employee_permissions",
  },
  {
    label: "Attendance Overview",
    icon: FiBell,
    href: "/manage/attendance-overview",
    moduleKey: "employees",
    active: true,
  },
];

const getAvatarUrl = (avatar) => {
  if (!avatar || typeof avatar !== "string") return "";
  if (/^(https?:|blob:|data:)/i.test(avatar)) return avatar;

  const base = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "").replace(
    /\/+$/,
    "",
  );
  return base ? `${base}/${avatar.replace(/^\/+/, "")}` : "";
};

const formatRole = (value) => {
  if (!value) return "—";
  return String(value)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const formatDate = (value) => {
  if (!value) return "";
  if (/[A-Za-z]/.test(String(value)) && !String(value).includes("T")) {
    return String(value);
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (value) => {
  if (!value) return "";
  if (/am|pm/i.test(String(value)) && !String(value).includes("T")) {
    return String(value);
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatDuration = (minutes, isOpen) => {
  if (minutes == null || minutes === "") return isOpen ? "Ongoing" : "—";

  const duration = Math.max(0, Number(minutes));
  const hours = Math.floor(duration / 60);
  const remainder = duration % 60;
  const label = hours
    ? `${hours}h${remainder ? ` ${remainder}m` : ""}`
    : `${remainder}m`;

  return isOpen ? `${label} (ongoing)` : label;
};

function EmployeeAvatar({ name, avatar }) {
  const photo = getAvatarUrl(avatar);

  if (photo) {
    return (
      <Image
        src={photo}
        alt={name || "Employee"}
        width={40}
        height={40}
        unoptimized
        className={styles.avatarImage}
      />
    );
  }

  return (
    <span className={styles.avatar} aria-hidden="true">
      {String(name || "?").charAt(0).toUpperCase()}
    </span>
  );
}

export default function UserLoginInfo() {
  const router = useRouter();
  const { showToast } = useToast();
  const { canView, ready } = usePermissions();
  const canSeeEmployees = ready && canView("employees");
  const employeeId =
    router.isReady && typeof router.query.slug === "string"
      ? router.query.slug
      : "";
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [filters, setFilters] = useState({ status: "", from: "", to: "" });
  const { page, setPage, isReady } = usePageQuery("page");
  const {
    data,
    isLoading,
    isUninitialized,
    isError,
    error,
  } = useGetEmployeeAttendanceDetailQuery(
    {
      employeeId,
      status: filters.status,
      from: filters.from,
      to: filters.to,
      page,
    },
    { skip: !isReady || !employeeId || !canSeeEmployees },
  );
  const [downloadAttendance, { isLoading: isExporting }] =
    useDownloadEmployeeAttendanceDetailMutation();

  const detail = data?.data || {};
  const employee = detail.employee || {};
  const summary = detail.summary || {};
  const sessions = Array.isArray(detail.sessions) ? detail.sessions : [];
  const pagination = detail.pagination || {};
  const showing = detail.showing || {};
  const statusOptions = useMemo(() => {
    const options = detail.filter_options?.statuses;
    return Array.isArray(options) ? options : [];
  }, [detail.filter_options?.statuses]);

  const totalSessions = Number(
    showing.total ?? pagination.total ?? summary.total_sessions ?? sessions.length,
  );
  const currentPage = Number(pagination.current_page) || page;
  const totalPages = Number(pagination.last_page) || 1;
  const perPage = Number(pagination.per_page) || 15;
  const startIndex =
    showing.from ?? pagination.from ?? (totalSessions ? (currentPage - 1) * perPage + 1 : 0);
  const endIndex =
    showing.to ??
    pagination.to ??
    (totalSessions ? Math.min(currentPage * perPage, totalSessions) : 0);
  const visibleNav = sidePanelItems.filter((item) => canView(item.moduleKey));

  const updateFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1, { replace: true });
  };

  const handleExport = async () => {
    try {
      const response = await downloadAttendance({
        employeeId,
        from: filters.from,
        to: filters.to,
      }).unwrap();

      if (response?.success === false || !(response?.blob instanceof Blob)) {
        showToast(
          response?.message || "Unable to export attendance CSV.",
          "error",
        );
        return;
      }

      const url = URL.createObjectURL(response.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = response.filename || `attendance-${employeeId}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      showToast(
        error?.data?.message ||
          error?.message ||
          "Unable to export attendance CSV.",
        "error",
      );
    }
  };

  if (!canSeeEmployees) return <Layout />;

  return (
    <Layout>
      <div className={`${pageStyles.pageShell} content`}>
        <aside className={pageStyles.sidePanel}>
          <div className={pageStyles.sideTitle}>
            Manage employees &amp; assignments
          </div>
          <nav
            className={pageStyles.sideNav}
            aria-label="Employee management navigation"
          >
            {visibleNav.map(({ label, icon: Icon, href, active }) => (
              <button
                type="button"
                key={label}
                className={`${pageStyles.sideNavItem} ${active ? pageStyles.sideNavItemActive : ""}`}
                onClick={() => router.push(href)}
              >
                <span className={pageStyles.navIconWrap}>
                  <Icon size={18} />
                </span>
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </aside>

        <main className={pageStyles.page}>
          <header className={pageStyles.pageHeader}>
            <div className={pageStyles.breadcrumbs}>
              Dashboard / Attendance Overview /{" "}
              <strong>{employee.name || employeeId || "Employee"}</strong>
            </div>
            <div className={pageStyles.headerRow}>
              <h1 className={pageStyles.title}>Attendance Detail</h1>
              <button
                type="button"
                className={pageStyles.backButton}
                onClick={() => router.push("/manage/attendance-overview")}
              >
                <FiArrowLeft size={16} />
                Back
              </button>
            </div>
          </header>

          <section className={styles.employeeSummary} aria-label="Employee summary">
            <div className={styles.employeeIdentity}>
              <EmployeeAvatar name={employee.name} avatar={employee.avatar_url} />
              <div className={styles.employeeText}>
                <strong>{employee.name || "—"}</strong>
                <span>
                  {employee.role_label || formatRole(employee.role)}
                  {employee.email ? ` · ${employee.email}` : ""}
                </span>
              </div>
            </div>
            <div className={styles.summaryStats}>
              <div className={styles.stat}>
                <span>Total sessions</span>
                <strong>{summary.total_sessions ?? 0}</strong>
              </div>
              <div className={styles.stat}>
                <span>Today</span>
                <strong>{summary.today ?? 0}</strong>
              </div>
              <div className={styles.stat}>
                <span>Active</span>
                <strong>{summary.open ?? 0}</strong>
              </div>
            </div>
          </section>

          <section className={styles.sessionsCard}>
            <div className={styles.sessionsTop}>
              <p>
                Showing <strong>{startIndex} - {endIndex}</strong> From{" "}
                <strong>{totalSessions}</strong> Sessions
              </p>
              <button
                type="button"
                className={styles.exportButton}
                onClick={handleExport}
                disabled={isExporting || !employeeId}
              >
                <CiExport aria-hidden="true" />
                {isExporting ? "Exporting..." : "Export CSV"}
              </button>
            </div>
            <div className={styles.filterBar}>
              <span className={styles.filterLine} aria-hidden="true" />
              <button
                type="button"
                className={styles.filtersButton}
                aria-expanded={filtersOpen}
                aria-controls="attendance-detail-filters"
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <FiSliders size={17} />
                Filters
              </button>
            </div>

            {filtersOpen ? (
              <div id="attendance-detail-filters" className={styles.filters}>
                <div className={styles.filterField}>
                  <label htmlFor="attendance-detail-status">Status:</label>
                  <select
                    id="attendance-detail-status"
                    value={filters.status}
                    onChange={(event) =>
                      updateFilter("status", event.target.value)
                    }
                  >
                    <option value="">All statuses</option>
                    {statusOptions.map((option) => (
                      <option
                        key={option.id ?? option.value}
                        value={option.id ?? option.value}
                      >
                        {option.name || option.label || formatRole(option.id)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className={`${styles.filterField} ${styles.dateFilter}`}>
                  <label htmlFor="attendance-detail-from">Login Date:</label>
                  <div className={styles.dateInputs}>
                    <input
                      id="attendance-detail-from"
                      type="date"
                      value={filters.from}
                      onChange={(event) =>
                        updateFilter("from", event.target.value)
                      }
                      aria-label="Login date from"
                    />
                    <input
                      type="date"
                      value={filters.to}
                      onChange={(event) => updateFilter("to", event.target.value)}
                      aria-label="Login date to"
                    />
                  </div>
                </div>
              </div>
            ) : null}

            <div className={styles.sessionsTableWrap}>
              {isLoading || isUninitialized || !isReady ? (
                <div className={styles.empty}>Loading attendance sessions...</div>
              ) : isError ? (
                <div className={styles.empty}>
                  {error?.data?.message || "Unable to load attendance sessions."}
                </div>
              ) : sessions.length ? (
                <table className={styles.sessionsTable}>
                  <thead>
                    <tr>
                      <th>Location &amp; IP</th>
                      <th>Date</th>
                      <th>Check In</th>
                      <th>Check Out</th>
                      <th>Duration</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sessions.map((session, index) => {
                      const statusValue = String(session.status || "").toLowerCase();
                      const isOpen =
                        session.session_open ??
                        (statusValue === "active" || statusValue === "open");
                      const statusLabel =
                        session.status_label ||
                        (isOpen ? "Active" : formatRole(session.status));
                      const DeviceIcon =
                        /mobile|phone|android|ios|app/i.test(
                          String(session.device || ""),
                        )
                          ? FiSmartphone
                          : FiMonitor;
                      const deviceLabel =
                        session.device_label || session.location_label || "Login";
                      const deviceMeta = [
                        session.device ? formatRole(session.device) : "",
                        session.ip_address || "",
                      ]
                        .filter(Boolean)
                        .join(" · ");

                      return (
                        <tr key={session.id ?? `${session.login_at}-${index}`}>
                          <td>
                            <div className={styles.locationCell}>
                              <span className={styles.deviceIcon} aria-hidden="true">
                                <DeviceIcon size={20} />
                              </span>
                              <span className={styles.locationText}>
                                <strong>{deviceLabel}</strong>
                                <span>{deviceMeta || "—"}</span>
                              </span>
                            </div>
                          </td>
                          <td>{formatDate(session.login_date || session.login_at) || "—"}</td>
                          <td>{formatTime(session.check_in || session.login_at) || "—"}</td>
                          <td>{formatTime(session.check_out || session.logout_at) || "—"}</td>
                          <td>{formatDuration(session.duration_minutes, isOpen)}</td>
                          <td>
                            <span
                              className={`${styles.statusBadge} ${
                                isOpen ? styles.statusActive : styles.statusLoggedOut
                              }`}
                            >
                              {statusLabel}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <div className={styles.empty}>No attendance sessions found.</div>
              )}
            </div>

            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onChange={setPage}
              align="center"
            />
          </section>
        </main>
      </div>
    </Layout>
  );
}
