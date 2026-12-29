import { useMemo, useState } from "react";
import Image from "next/image";
import {
  FiArrowLeft,
  FiDownload,
  FiEye,
  FiSearch,
  FiSliders,
} from "react-icons/fi";
import { LuClock3, LuLaptop, LuSmartphone, LuUserRound } from "react-icons/lu";
import Pagination, {
  usePageQuery,
} from "@/common-components/pagination/Pagination";
import { useRouter } from "next/router";
import {
  useDownloadEmployeeAttendanceDetailMutation,
  useDownloadEmployeeAttendanceMutation,
  useGetEmployeeAttendanceQuery,
} from "@/redux/apis/employeeApi";
import usePermissions from "@/custom-hooks/permissions/usePermissions";
import { useToast } from "@/custom-hooks/toast/ToastProvider";
import pageStyles from "@/pages/manage/employee/EmployeePage.module.css";
import styles from "./AttendanceOverview.module.css";

const AVATAR_TONES = ["purple", "blue", "pink", "teal", "orange", "indigo"];

const SUMMARY_ITEMS = [
  { key: "present", label: "Present", icon: LuUserRound, tone: "green" },
  { key: "halfDay", label: "Half Day", icon: LuClock3, tone: "purple" },
  { key: "absent", label: "Absent", icon: LuUserRound, tone: "orange" },
  { key: "late", label: "Late", icon: LuClock3, tone: "amber" },
];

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

const formatRole = (role) => {
  if (!role) return "—";

  return String(role)
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const parseDate = (value) => {
  if (!value) return null;
  const iso = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

const formatLoginDate = (value) => {
  if (!value) return "";
  if (/[A-Za-z]/.test(String(value)) && !String(value).includes("T")) {
    return String(value);
  }

  const date = parseDate(value);
  if (!date) return String(value);

  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatAsOnDate = (value) => {
  const date = parseDate(value);
  if (!date) return value ? String(value) : "";

  return date
    .toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })
    .replace(/ (\d{4})$/, ", $1");
};

const formatLoginTime = (value) => {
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

const pick = (...values) =>
  values.find((value) => value != null && value !== "");

const asText = (value) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";

const mapRow = (item) => {
  const employee =
    item?.employee && typeof item.employee === "object" ? item.employee : item;
  const login =
    item?.last_login && typeof item.last_login === "object"
      ? item.last_login
      : item?.login && typeof item.login === "object"
        ? item.login
        : null;

  return {
    id: pick(employee?.id, item?.id, item?.employee_id),
    employeeId: pick(
      item?.employee?.id,
      item?.employee_id,
      employee?.id,
      item?.id,
    ),
    sessionId: item?.session_id,
    name: pick(employee?.name, item?.employee_name, item?.name) || "—",
    avatar: pick(
      employee?.avatar_url,
      employee?.avatar,
      item?.avatar_url,
      item?.photo,
    ),
    role: pick(
      employee?.role_name,
      employee?.role_label,
      item?.role_label,
      item?.role_name,
      employee?.role,
      item?.role,
    ),
    status: pick(item?.attendance_status, item?.status, employee?.status),
    statusLabel: asText(
      pick(
        item?.status_label,
        item?.attendance_status_label,
        item?.account_status_label,
        employee?.status_label,
      ),
    ),
    checkIn: asText(
      pick(
        item?.check_in,
        item?.check_in_time,
        item?.login_time,
        item?.last_login_time,
        login?.time,
        login?.login_time,
      ),
    ),
    checkOut: asText(
      pick(
        item?.check_out,
        item?.check_out_time,
        item?.logout_time,
        item?.logout_at,
      ),
    ),
    checkInAt: asText(
      pick(
        item?.logged_in_at,
        item?.login_at,
        item?.last_login_at,
        typeof item?.last_login === "string" ? item.last_login : "",
        login?.logged_in_at,
        login?.at,
        login?.datetime,
      ),
    ),
    date: asText(
      pick(
        item?.date,
        item?.attendance_date,
        item?.login_date,
        item?.last_login_date,
        login?.date,
        login?.login_date,
      ),
    ),
    device: asText(pick(item?.device, item?.device_type, item?.platform)),
    deviceLabel: asText(
      pick(
        item?.device_label,
        item?.location_label,
        item?.check_in_label,
        item?.source,
      ),
    ),
    ip: asText(
      pick(
        item?.ip_address,
        item?.ip,
        item?.last_login_ip,
        login?.ip_address,
        login?.ip,
      ),
    ),
  };
};

const unwrapAttendance = (data) => {
  const root =
    data?.data && typeof data.data === "object" && !Array.isArray(data.data)
      ? data.data
      : data || {};

  const list =
    root.attendance ||
    root.attendances ||
    root.sessions ||
    root.logins ||
    root.records ||
    root.employees ||
    root.items ||
    root.data ||
    [];
  const rows = Array.isArray(list) ? list : list?.data || list?.items || [];
  const listPagination = Array.isArray(list)
    ? null
    : list?.pagination ||
      list?.meta ||
      (list?.current_page != null || list?.total != null ? list : null);
  const pagination =
    root.pagination ||
    listPagination ||
    root.meta ||
    (root.current_page != null || root.total != null ? root : {});

  const filterOptions = root.filter_options || {};
  const cards = root.cards && typeof root.cards === "object" ? root.cards : {};

  return {
    rows: rows.map(mapRow),
    pagination,
    showing: root.showing || {},
    date: cards.date || root.date || "",
    cards: {
      present: Number(cards.present ?? 0),
      halfDay: Number(cards.half_day ?? 0),
      absent: Number(cards.absent ?? 0),
      late: Number(cards.late ?? 0),
    },
    capabilities: {
      canSearch: root.capabilities?.can_search_employees !== false,
      canFilter: root.capabilities?.can_filter_employees !== false,
    },
    filterOptions: {
      roles: Array.isArray(filterOptions.roles) ? filterOptions.roles : [],
      employees: Array.isArray(filterOptions.employees)
        ? filterOptions.employees
        : [],
      statuses: Array.isArray(filterOptions.statuses)
        ? filterOptions.statuses
        : [],
    },
  };
};

const toOption = (item) => {
  if (typeof item === "string" || typeof item === "number") {
    return { value: String(item), label: formatRole(item) };
  }

  const value = item?.id ?? item?.value ?? item?.name;
  if (value == null || value === "") return null;

  return {
    value: String(value),
    label: String(item?.name || item?.label || formatRole(value)),
  };
};

const saveCsv = (response, fallbackName) => {
  if (response?.success === false || !(response?.blob instanceof Blob)) {
    return response?.message || "Unable to export attendance CSV.";
  }

  const url = URL.createObjectURL(response.blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = response.filename || fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return "";
};

const resolveStatus = (row) => {
  const raw = String(row.status || "").toLowerCase();
  const label =
    row.statusLabel ||
    (raw ? formatRole(raw) : row.checkOut ? "Checked Out" : "Checked In");
  const token = `${raw} ${label}`.toLowerCase();
  const tone = /out|absent/.test(token)
    ? "out"
    : /late/.test(token)
      ? "late"
      : /half/.test(token)
        ? "half"
        : "in";

  return { label, tone };
};

function EmployeeAvatar({ name, photo }) {
  if (photo) {
    return (
      <Image
        src={photo}
        alt={name}
        width={40}
        height={40}
        unoptimized
        className={styles.avatarImg}
      />
    );
  }

  const tone =
    AVATAR_TONES[String(name || "?").charCodeAt(0) % AVATAR_TONES.length];

  return (
    <div className={`${styles.avatar} ${styles[`avatar_${tone}`]}`}>
      {String(name || "?")
        .charAt(0)
        .toUpperCase()}
    </div>
  );
}

export default function AttendanceOverview() {
  const router = useRouter();
  const { showToast } = useToast();
  const { canView, ready } = usePermissions();
  const canSeeEmployees = ready && canView("employees");
  const [downloadAttendance, { isLoading: isExporting }] =
    useDownloadEmployeeAttendanceMutation();
  const [downloadDetail] = useDownloadEmployeeAttendanceDetailMutation();
  const [downloadingId, setDownloadingId] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [filters, setFilters] = useState({
    search: "",
    role: "",
    employeeId: "",
    status: "",
    from: "",
    to: "",
  });
  const { page, setPage, isReady } = usePageQuery("page");

  const { data, isLoading, isUninitialized, isError, error } =
    useGetEmployeeAttendanceQuery(
      {
        search: filters.search.trim(),
        role: filters.role,
        employeeId: filters.employeeId,
        status: filters.status,
        from: filters.from,
        to: filters.to,
        page,
      },
      { skip: !isReady || !canSeeEmployees },
    );

  const attendance = useMemo(() => unwrapAttendance(data), [data]);
  const rows = attendance.rows;
  const pagination = attendance.pagination;
  const showing = attendance.showing || {};
  const filterOptions = attendance.filterOptions;
  const summaryReady = isReady && !isUninitialized && !isLoading && !isError;

  const totalCount =
    Number(showing?.total ?? pagination?.total ?? rows.length) || 0;
  const totalPages = pagination?.last_page || 1;
  const currentPage = pagination?.current_page || page;
  const perPage = pagination?.per_page || 10;
  const startIndex =
    showing?.from ??
    pagination?.from ??
    (totalCount ? (currentPage - 1) * perPage + 1 : 0);
  const endIndex =
    showing?.to ??
    pagination?.to ??
    (totalCount ? Math.min(currentPage * perPage, totalCount) : 0);

  const roleOptions = useMemo(
    () => filterOptions.roles.map(toOption).filter(Boolean),
    [filterOptions.roles],
  );
  const employeeOptions = useMemo(
    () => filterOptions.employees.map(toOption).filter(Boolean),
    [filterOptions.employees],
  );
  const statusOptions = useMemo(
    () => filterOptions.statuses.map(toOption).filter(Boolean),
    [filterOptions.statuses],
  );
  const asOnLabel = formatAsOnDate(attendance.date || filters.from);

  const handleFilterChange = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1, { replace: true });
  };

  const handleExport = async () => {
    try {
      const response = await downloadAttendance({
        from: filters.from,
        to: filters.to,
      }).unwrap();
      const message = saveCsv(response, "attendance.csv");
      if (message) showToast(message, "error");
    } catch (exportError) {
      showToast(
        exportError?.data?.message ||
          exportError?.message ||
          "Unable to export attendance CSV.",
        "error",
      );
    }
  };

  const handleRowExport = async (row) => {
    if (!row.employeeId) return;

    setDownloadingId(row.employeeId);
    try {
      const response = await downloadDetail({
        employeeId: row.employeeId,
        from: filters.from,
        to: filters.to,
      }).unwrap();
      const message = saveCsv(response, `attendance-${row.employeeId}.csv`);
      if (message) showToast(message, "error");
    } catch (exportError) {
      showToast(
        exportError?.data?.message ||
          exportError?.message ||
          "Unable to export attendance CSV.",
        "error",
      );
    } finally {
      setDownloadingId(null);
    }
  };

  if (!canSeeEmployees) return null;

  return (
    <>
      <header className={pageStyles.pageHeader}>
        <div className={pageStyles.breadcrumbs}>
          Dashboard / Manage / Employee Management
        </div>

        <div className={pageStyles.headerRow}>
          <h1 className={pageStyles.title}>Attendance Overview</h1>

          <div className={styles.headerActions}>
            <button
              type="button"
              className={styles.exportButton}
              onClick={handleExport}
              disabled={isExporting}
            >
              <FiDownload size={15} aria-hidden="true" />
              Export CSV
            </button>
            <button
              type="button"
              className={pageStyles.backButton}
              onClick={() => router.push("/manage/employee")}
            >
              <FiArrowLeft size={16} aria-hidden="true" />
              Back
            </button>
          </div>
        </div>
      </header>

      <section className={styles.summaryCard} aria-label="Attendance summary">
        <h2 className={styles.summaryTitle}>
          Attendance Summary
          {asOnLabel ? (
            <span className={styles.summaryDate}>{`(As on ${asOnLabel})`}</span>
          ) : null}
        </h2>

        <div className={styles.summaryGrid}>
          {SUMMARY_ITEMS.map(({ key, label, icon: Icon, tone }) => (
            <article key={key} className={styles.metric}>
              <span
                className={`${styles.metricIcon} ${styles[`tone_${tone}`]}`}
              >
                <Icon size={18} aria-hidden="true" />
              </span>
              <span className={styles.metricLabel}>{label}</span>
              <strong className={styles.metricValue}>
                {summaryReady ? attendance.cards[key] : "—"}
              </strong>
            </article>
          ))}
        </div>
      </section>

      <section className={styles.card}>
        <div className={styles.tableTop}>
          <p className={styles.showing}>
            Showing <strong>{`${startIndex} - ${endIndex}`}</strong> From{" "}
            <strong>{totalCount}</strong>{" "}
            {totalCount === 1 ? "Employee" : "Employees"}
          </p>

          <div className={styles.tableTools}>
            {attendance.capabilities.canSearch ? (
              <form
                className={styles.searchWrap}
                onSubmit={(event) => event.preventDefault()}
              >
                <input
                  type="text"
                  value={filters.search}
                  onChange={(event) =>
                    handleFilterChange("search", event.target.value)
                  }
                  placeholder="Search Employee"
                  className={styles.searchInput}
                  aria-label="Search Employee"
                />
                <FiSearch size={15} className={styles.searchIcon} />
              </form>
            ) : null}
          </div>
        </div>

        {attendance.capabilities.canFilter ? (
          <div className={styles.filterBar}>
            <span className={styles.filterBarLine} aria-hidden="true" />
            <button
              type="button"
              className={styles.filterBtn}
              aria-expanded={filtersOpen}
              aria-controls="attendance-filters"
              onClick={() => setFiltersOpen((open) => !open)}
            >
              <FiSliders size={14} aria-hidden="true" />
              Filters
            </button>
          </div>
        ) : null}

        {attendance.capabilities.canFilter ? (
          <div
            id="attendance-filters"
            className={`${styles.filtersWrap} ${filtersOpen ? styles.filtersOpen : ""}`}
            inert={filtersOpen ? undefined : true}
          >
            <div className={styles.filters}>
              <div className={styles.field}>
                <label htmlFor="attendance-role">Role:</label>
                <select
                  id="attendance-role"
                  className={`${styles.select} ${filters.role ? styles.filled : ""}`}
                  value={filters.role}
                  onChange={(event) =>
                    handleFilterChange("role", event.target.value)
                  }
                >
                  <option value="">All roles</option>
                  {roleOptions.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="attendance-employee">Employee:</label>
                <select
                  id="attendance-employee"
                  className={`${styles.select} ${filters.employeeId ? styles.filled : ""}`}
                  value={filters.employeeId}
                  onChange={(event) =>
                    handleFilterChange("employeeId", event.target.value)
                  }
                >
                  <option value="">All employees</option>
                  {employeeOptions.map((employee) => (
                    <option key={employee.value} value={employee.value}>
                      {employee.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="attendance-status">Status:</label>
                <select
                  id="attendance-status"
                  className={`${styles.select} ${filters.status ? styles.filled : ""}`}
                  value={filters.status}
                  onChange={(event) =>
                    handleFilterChange("status", event.target.value)
                  }
                >
                  <option value="">All statuses</option>
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.field}>
                <label htmlFor="attendance-from">Date:</label>
                <div className={styles.dateRow}>
                  <input
                    id="attendance-from"
                    type="date"
                    className={`${styles.dateInput} ${filters.from ? styles.filled : ""}`}
                    value={filters.from}
                    onChange={(event) =>
                      handleFilterChange("from", event.target.value)
                    }
                    aria-label="Date from"
                  />
                  <input
                    type="date"
                    className={`${styles.dateInput} ${filters.to ? styles.filled : ""}`}
                    value={filters.to}
                    onChange={(event) =>
                      handleFilterChange("to", event.target.value)
                    }
                    aria-label="Date to"
                  />
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <div className={styles.tableWrap}>
          {!isReady || isUninitialized || isLoading ? (
            <div className={styles.empty}>Loading attendance...</div>
          ) : isError ? (
            <div className={styles.empty}>
              {error?.data?.message || "Unable to load attendance."}
            </div>
          ) : (
            <div className={styles.tableScroll}>
              <div className={`${styles.cols} ${styles.tableHead}`}>
                <span>Employee</span>
                <span>Location &amp; IP</span>
                <span>Date</span>
                <span>Check In</span>
                <span>Check Out</span>
                <span>Status</span>
                <span>Action</span>
              </div>

              {rows.length > 0 ? (
                <div className={styles.attendanceList}>
                  {rows.map((row, index) => {
                    const { label: statusLabel, tone } = resolveStatus(row);
                    const dateLabel = formatLoginDate(
                      row.date || row.checkInAt || row.checkIn,
                    );
                    const checkIn = formatLoginTime(
                      row.checkIn || row.checkInAt,
                    );
                    const checkOut = formatLoginTime(row.checkOut);
                    const DeviceIcon = /mobile|phone|android|ios|app/i.test(
                      `${row.device} ${row.deviceLabel}`,
                    )
                      ? LuSmartphone
                      : LuLaptop;
                    const locationTitle =
                      row.deviceLabel ||
                      (row.device
                        ? `${formatRole(row.device)} Check-in`
                        : "Check-in");
                    const locationMeta = [
                      row.device ? formatRole(row.device) : "",
                      row.ip,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <article
                        key={row.sessionId ?? row.id ?? `${row.name}-${index}`}
                        className={`${styles.cols} ${styles.attendanceRow}`}
                      >
                        <div className={styles.employee}>
                          <EmployeeAvatar
                            name={row.name}
                            photo={getAvatarUrl(row.avatar)}
                          />
                          <div className={styles.employeeInfo}>
                            <span className={styles.name}>{row.name}</span>
                            <span className={styles.role}>
                              {formatRole(row.role)}
                            </span>
                          </div>
                        </div>

                        <div className={styles.device}>
                          <span
                            className={styles.deviceIcon}
                            aria-hidden="true"
                          >
                            <DeviceIcon size={18} />
                          </span>
                          <span className={styles.deviceInfo}>
                            <span className={styles.deviceLabel}>
                              {locationTitle}
                            </span>
                            <span className={styles.deviceMeta}>
                              {locationMeta || "—"}
                            </span>
                          </span>
                        </div>

                        <div className={styles.dataCell}>
                          {dateLabel || <span className={styles.muted}>—</span>}
                        </div>
                        <div className={styles.dataCell}>
                          {checkIn || <span className={styles.muted}>—</span>}
                        </div>
                        <div className={styles.dataCell}>
                          {checkOut || <span className={styles.muted}>—</span>}
                        </div>
                        <div>
                          <span
                            className={`${styles.badge} ${styles[`badge_${tone}`]}`}
                          >
                            {statusLabel}
                          </span>
                        </div>
                        <div className={styles.actions}>
                          <button
                            type="button"
                            className={styles.iconButton}
                            onClick={() =>
                              router.push(
                                `/manage/attendance-overview/${row.employeeId}`,
                              )
                            }
                            disabled={!row.employeeId}
                            aria-label={`View attendance details for ${row.name}`}
                          >
                            <FiEye size={15} />
                          </button>
                          {/* <button
                            type="button"
                            className={styles.iconButton}
                            onClick={() => handleRowExport(row)}
                            disabled={
                              !row.employeeId ||
                              downloadingId === row.employeeId
                            }
                            aria-label={`Download attendance for ${row.name}`}
                          >
                            <FiDownload size={15} />
                          </button> */}
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className={styles.empty}>No attendance records found.</div>
              )}
            </div>
          )}
        </div>

        <Pagination
          page={currentPage}
          totalPages={totalPages}
          onChange={setPage}
          align="center"
          hideOnSinglePage={false}
        />
      </section>
    </>
  );
}
