import { useMemo, useState } from "react";
import Image from "next/image";
import {
  FiChevronDown,
  FiEye,
  FiMonitor,
  FiSearch,
  FiSliders,
  FiSmartphone,
  FiX,
} from "react-icons/fi";
import Pagination, {
  usePageQuery,
} from "@/common-components/pagination/Pagination";
import { useGetEmployeeAttendanceQuery } from "@/redux/apis/employeeApi";
import usePermissions from "@/custom-hooks/permissions/usePermissions";
import styles from "./AttendanceOverview.module.css";

const AVATAR_TONES = ["purple", "blue", "pink", "teal", "orange", "indigo"];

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

const formatLoginDate = (value) => {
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

const formatLoginTime = (value) => {
  if (!value) return "";
  if (/am|pm/i.test(String(value)) && !String(value).includes("T")) {
    return String(value);
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);

  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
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
    status: pick(
      employee?.account_status,
      employee?.status,
      item?.account_status,
      item?.status,
    ),
    statusLabel: asText(
      pick(item?.account_status_label, employee?.account_status_label),
    ),
    sessionOpen:
      typeof item?.session_open === "boolean" ? item.session_open : null,
    logoutAt: asText(pick(item?.check_out, item?.logout_at)),
    logoutTime: asText(pick(item?.check_out, item?.logout_time)),
    device: asText(pick(item?.device, item?.device_type)),
    deviceLabel: asText(
      pick(item?.device_label, item?.location_label, item?.source),
    ),
    email: asText(pick(employee?.email, item?.email)),
    loginAt: asText(
      pick(
        item?.logged_in_at,
        item?.login_at,
        item?.last_login_at,
        item?.check_in,
        typeof item?.last_login === "string" ? item.last_login : "",
        login?.logged_in_at,
        login?.at,
        login?.datetime,
      ),
    ),
    loginDate: asText(
      pick(
        item?.login_date,
        item?.last_login_date,
        login?.date,
        login?.login_date,
      ),
    ),
    loginTime: asText(
      pick(item?.login_time, item?.last_login_time, login?.time, login?.login_time),
    ),
    ip: asText(
      pick(item?.ip_address, item?.ip, item?.last_login_ip, login?.ip_address, login?.ip),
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

  return {
    rows: rows.map(mapRow),
    pagination,
    showing: root.showing || {},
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

function EmployeeAvatar({ name, photo }) {
  if (photo) {
    return (
      <Image
        src={photo}
        alt={name}
        width={36}
        height={36}
        unoptimized
        className={styles.avatarImg}
      />
    );
  }

  const tone = AVATAR_TONES[String(name || "?").charCodeAt(0) % AVATAR_TONES.length];

  return (
    <div className={`${styles.avatar} ${styles[`avatar_${tone}`]}`}>
      {String(name || "?").charAt(0).toUpperCase()}
    </div>
  );
}

export default function AttendanceOverview() {
  const { canView, ready } = usePermissions();
  const canSeeEmployees = ready && canView("employees");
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

  const totalCount = Number(showing?.total ?? pagination?.total ?? rows.length) || 0;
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
  const [selectedRow, setSelectedRow] = useState(null);

  const handleFilterChange = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1, { replace: true });
  };

  if (!canSeeEmployees) return null;

  return (
    <section className={styles.card}>
      <div className={styles.tableTop}>
        <p className={styles.showing}>
          Showing <strong>{`${startIndex} - ${endIndex}`}</strong> from{" "}
          <strong>{totalCount}</strong>{" "}
          {totalCount === 1 ? "employee" : "employees"}
        </p>

        <form
          className={styles.searchWrap}
          onSubmit={(event) => event.preventDefault()}
        >
          <input
            type="text"
            value={filters.search}
            onChange={(event) => handleFilterChange("search", event.target.value)}
            placeholder="Search employees"
            className={styles.searchInput}
            aria-label="Search employees"
          />
          <FiSearch size={15} className={styles.searchIcon} />
        </form>
      </div>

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
            onChange={(event) => handleFilterChange("role", event.target.value)}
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
          <label htmlFor="attendance-status">Account Status:</label>
          <select
            id="attendance-status"
            className={`${styles.select} ${filters.status ? styles.filled : ""}`}
            value={filters.status}
            onChange={(event) => handleFilterChange("status", event.target.value)}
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
          <label htmlFor="attendance-from">Login Date:</label>
          <div className={styles.dateRow}>
            <input
              id="attendance-from"
              type="date"
              className={`${styles.dateInput} ${filters.from ? styles.filled : ""}`}
              value={filters.from}
              onChange={(event) => handleFilterChange("from", event.target.value)}
              aria-label="Login date from"
            />
            <input
              type="date"
              className={`${styles.dateInput} ${filters.to ? styles.filled : ""}`}
              value={filters.to}
              onChange={(event) => handleFilterChange("to", event.target.value)}
              aria-label="Login date to"
            />
          </div>
        </div>
        </div>
      </div>

      <div className={styles.filterBar}>
        <div className={styles.borderLine} />
        <button
          type="button"
          className={styles.filterBtn}
          aria-expanded={filtersOpen}
          aria-controls="attendance-filters"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <FiSliders size={14} />
          Filters
          <FiChevronDown
            size={16}
            className={`${styles.chevron} ${filtersOpen ? styles.chevronUp : ""}`}
            aria-hidden="true"
          />
        </button>
      </div>

      <div className={styles.tableWrap}>
        {!isReady || isUninitialized || isLoading ? (
          <div className={styles.empty}>Loading attendance...</div>
        ) : isError ? (
          <div className={styles.empty}>
            {error?.data?.message || "Unable to load attendance."}
          </div>
        ) : rows.length > 0 ? (
          <div className={styles.attendanceList}>
            {rows.map((row, index) => {
              const statusValue = String(row.status || "").toLowerCase();
              const isOpen =
                row.sessionOpen ??
                !(row.logoutAt || row.logoutTime || statusValue === "logged_out");
              const statusLabel = isOpen
                ? row.statusLabel || "Active"
                : "Logged out";
              const dateLabel = formatLoginDate(row.loginDate || row.loginAt);
              const loginTime = formatLoginTime(row.loginTime || row.loginAt);
              const logoutTime = formatLoginTime(row.logoutTime);
              const DeviceIcon = /mobile|phone|android|ios|app/i.test(row.device)
                ? FiSmartphone
                : FiMonitor;

              return (
                <article
                  key={row.sessionId ?? row.id ?? `${row.name}-${index}`}
                  className={styles.attendanceRow}
                >
                  <div className={styles.employee}>
                    <EmployeeAvatar
                      name={row.name}
                      photo={getAvatarUrl(row.avatar)}
                    />
                    <div className={styles.employeeInfo}>
                      <span className={styles.name}>{row.name}</span>
                      <span className={styles.role}>{formatRole(row.role)}</span>
                    </div>
                  </div>

                  <div className={styles.device}>
                    <span className={styles.deviceIcon} aria-hidden="true">
                      <DeviceIcon size={21} />
                    </span>
                    <span className={styles.deviceInfo}>
                      <span className={styles.deviceLabel}>
                        {row.deviceLabel || "Login"}
                      </span>
                      <span className={styles.deviceMeta}>
                        {row.device ? formatRole(row.device) : "—"}
                        {row.ip ? ` · ${row.ip}` : ""}
                      </span>
                    </span>
                  </div>

                  <div className={styles.dataCell}>
                    {dateLabel || <span className={styles.muted}>—</span>}
                  </div>
                  <div className={styles.dataCell}>
                    {loginTime || <span className={styles.muted}>—</span>}
                  </div>
                  <div className={styles.dataCell}>
                    {logoutTime || <span className={styles.muted}>—</span>}
                  </div>
                  <div className={styles.statusCell}>
                    <span
                      className={`${styles.badge} ${
                        isOpen ? styles.badgeActive : styles.badgeLoggedOut
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div className={styles.viewCell}>
                    <button
                      type="button"
                      className={styles.viewButton}
                      onClick={() => setSelectedRow(row)}
                      aria-label={`View attendance details for ${row.name}`}
                    >
                      <FiEye size={16} />
                      View
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className={styles.empty}>No attendance records found.</div>
        )}
      </div>

      <Pagination
        page={currentPage}
        totalPages={totalPages}
        onChange={setPage}
        align="center"
      />

      {selectedRow ? (
        <div
          className={styles.modalBackdrop}
          role="presentation"
          onClick={() => setSelectedRow(null)}
        >
          <section
            className={styles.detailsModal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="attendance-details-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 id="attendance-details-title">Attendance details</h2>
              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setSelectedRow(null)}
                aria-label="Close attendance details"
              >
                <FiX size={20} />
              </button>
            </div>
            <div className={styles.modalEmployee}>
              <EmployeeAvatar
                name={selectedRow.name}
                photo={getAvatarUrl(selectedRow.avatar)}
              />
              <div className={styles.employeeInfo}>
                <span className={styles.name}>{selectedRow.name}</span>
                <span className={styles.role}>{formatRole(selectedRow.role)}</span>
              </div>
            </div>
            <dl className={styles.detailsGrid}>
              <div>
                <dt>Email</dt>
                <dd>{selectedRow.email || "—"}</dd>
              </div>
              <div>
                <dt>Device</dt>
                <dd>
                  {selectedRow.deviceLabel ||
                    formatRole(selectedRow.device) ||
                    "—"}
                </dd>
              </div>
              <div>
                <dt>IP address</dt>
                <dd>{selectedRow.ip || "—"}</dd>
              </div>
              <div>
                <dt>Login</dt>
                <dd>
                  {formatLoginDate(selectedRow.loginDate || selectedRow.loginAt)}{" "}
                  {formatLoginTime(selectedRow.loginTime || selectedRow.loginAt)}
                </dd>
              </div>
              <div>
                <dt>Logout</dt>
                <dd>
                  {selectedRow.logoutAt || selectedRow.logoutTime
                    ? formatLoginTime(selectedRow.logoutTime || selectedRow.logoutAt)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  {selectedRow.sessionOpen ??
                  !(selectedRow.logoutAt || selectedRow.logoutTime)
                    ? selectedRow.statusLabel || "Active"
                    : "Logged out"}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      ) : null}
    </section>
  );
}

