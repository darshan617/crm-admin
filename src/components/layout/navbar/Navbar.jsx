import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  FiBell,
  FiSearch,
  FiChevronDown,
  FiX,
  FiUser,
  FiTrash2,
} from "react-icons/fi";
import styles from "./Navbar.module.css";
import {
  TbLayoutSidebarLeftExpand,
  TbLayoutSidebarRightExpand,
} from "react-icons/tb";
import { CiSettings } from "react-icons/ci";
import { MdLogout } from "react-icons/md";
import Cookies from "js-cookie";
import { useToast } from "@/custom-hooks/toast/ToastProvider";
import { useRouter } from "next/router";
import Image from "next/image";
import { useMyProfileQuery, useLogoutMutation } from "@/redux/apis/authApi";
import {
  useNotificationQuery,
  useNotificationReadMutation,
  useNotificationDeleteMutation,
} from "@/redux/apis/notificationApi";
import { useGlobalSearchQuery } from "@/redux/apis/globalSearchApi";
import Link from "next/link";

const subscribeToUserCookie = (onStoreChange) => {
  window.addEventListener("crm-user-updated", onStoreChange);
  return () => window.removeEventListener("crm-user-updated", onStoreChange);
};
const getUserCookieSnapshot = () => Cookies.get("CRM_USER") || null;
const getServerUserCookieSnapshot = () => null;

const resolveAvatarUrl = (avatar) => {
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

  if (!base) return avatar;

  return `${base}/${avatar.replace(/^\/+/, "")}`;
};

// The backend's expected body key is unknown, so the id is sent under every
// common name. Once the Network tab shows which key the server reads, keep
// only that one and delete the others.
const buildBody = (list) => ({
  ids: list,
  notification_ids: list,
  id: list[0],
  notification_id: list[0],
});

// Reads the first non-empty value among possible field names
const pick = (item, keys) => {
  for (const key of keys) {
    if (item?.[key]) return item[key];
  }
  return null;
};

const Navbar = ({ sidebarCollapsed, onToggleSidebar }) => {
  const { showToast } = useToast();
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchExpanded, setMobileSearchExpanded] = useState(false);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  // ids marked read in this session (instant UI feedback)
  const [readIds, setReadIds] = useState([]);
  // ids deleted with the bin icon in this session (instant UI feedback)
  const [dismissedIds, setDismissedIds] = useState([]);
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const userCookie = useSyncExternalStore(
    subscribeToUserCookie,
    getUserCookieSnapshot,
    getServerUserCookieSnapshot,
  );

  const { data: notificationResponse } = useNotificationQuery(undefined, {
    skip: !userCookie,
  });
  const {
    currentData: searchResponse,
    isFetching: isSearchFetching,
    isError: isSearchError,
  } = useGlobalSearchQuery(
    { query: debouncedSearchTerm, limit: 5 },
    {
      skip: !userCookie || debouncedSearchTerm.length < 2,
    },
  );
  const [notificationReadMutation] = useNotificationReadMutation();
  const [notificationDeleteMutation] = useNotificationDeleteMutation();

  const notificationData = notificationResponse?.data || {};

  const notifications = useMemo(() => {
    const items = Array.isArray(notificationData.items)
      ? notificationData.items
      : [];

    return items
      .filter(
        (item) =>
          !dismissedIds.includes(item.id) &&
          !pick(item, ["is_dismissed", "dismissed", "dismissed_at"]),
      )
      .map((item) => ({
        id: item.id,
        title: item.title || "-",
        label: item.label || "",
        status: item.lead_status || "",
        meta: item.meta || item.follow_up_label || "",
        bucket: item.bucket,
        isOverdue: Boolean(item.is_overdue),
        unread:
          !pick(item, ["is_read", "read", "read_at"]) &&
          !readIds.includes(item.id),
      }));
  }, [notificationData.items, readIds, dismissedIds]);

  const unreadCount = notifications?.filter((n) => n.unread).length;

  const userData = useMemo(() => {
    if (!userCookie) return {};

    try {
      return JSON.parse(userCookie);
    } catch (error) {
      console.error("Invalid CRM_USER cookie:", error);
      return {};
    }
  }, [userCookie]);
  const { data: profileResponse } = useMyProfileQuery(undefined, {
    skip: !userCookie,
  });
  const companyLogoSrc = resolveAvatarUrl(
    profileResponse?.data?.company_logo_url ||
      profileResponse?.data?.company_logo,
  );
  const [failedCompanyLogoSrc, setFailedCompanyLogoSrc] = useState("");
  console.log(companyLogoSrc, failedCompanyLogoSrc);

  const displayCompanyLogoSrc =
    companyLogoSrc && companyLogoSrc !== failedCompanyLogoSrc
      ? companyLogoSrc
      : "/logo.png";
  const profile = profileResponse?.data?.profile;
  const displayName = profile?.name || userData?.name || "";
  const nameInitial = displayName.trim().charAt(0).toUpperCase() || "-";
  const avatarSrc = resolveAvatarUrl(
    profile?.avatar_url || userData?.avatar_url,
  );
  const [avatarFailed, setAvatarFailed] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarSrc]);

  useEffect(() => {
    const trimmedSearch = searchTerm.trim();
    const timeoutId = window.setTimeout(
      () => setDebouncedSearchTerm(trimmedSearch),
      trimmedSearch ? 300 : 0,
    );
    return () => window.clearTimeout(timeoutId);
  }, [searchTerm]);

  useEffect(() => {
    if (mobileSearchExpanded) {
      searchInputRef.current?.focus();
    }
  }, [mobileSearchExpanded]);

  const searchGroups = Array.isArray(searchResponse?.data?.results)
    ? searchResponse.data.results.filter(
        (group) => Array.isArray(group.items) && group.items.length > 0,
      )
    : [];
  const isWaitingForSearch =
    searchTerm.trim().length >= 2 && searchTerm.trim() !== debouncedSearchTerm;

  const handleSearchIconClick = () => {
    if (
      window.matchMedia("(max-width: 575px)").matches &&
      !mobileSearchExpanded
    ) {
      setMobileSearchExpanded(true);
    }

    setSearchOpen(true);
    searchInputRef.current?.focus();
  };

  const handleNotificationRead = async (ids) => {
    const list = Array.isArray(ids) ? ids : [ids];
    const body = {
      id: ids,
    };

    setReadIds((prev) => [...new Set([...prev, ...list])]);

    try {
      const res = await notificationReadMutation(body).unwrap();
      if (res?.message) showToast(res.message, "success");
      if (!res?.success || !res?.data?.dismissed) {
        setReadIds((prev) => prev.filter((id) => !list.includes(id)));
      }
    } catch (error) {
      setReadIds((prev) => prev.filter((id) => !list.includes(id)));
      const msg = error?.data?.message;
      if (msg) showToast(msg, "error");
    }
  };

  const handleNotificationDelete = async (id) => {
    const body = buildBody([id]);

    setDismissedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));

    try {
      const res = await notificationDeleteMutation(body).unwrap();
      console.log(res);

      if (!res?.success || !res?.data?.deleted) {
        setDismissedIds((prev) => prev.filter((x) => x !== id));
        if (res?.message) showToast(res.message, "success");
        return;
      }

      if (res?.message) showToast(res.message, "success");
    } catch (error) {
      setDismissedIds((prev) => prev.filter((x) => x !== id));
      const msg = error?.data?.message;
      if (msg) showToast(msg, "error");
    }
  };

  // Open a notification: mark it read, close the panel, go to follow-up details
  const handleNotificationClick = (id) => {
    handleNotificationRead(id); // fire and forget, don't block navigation
    setNotificationOpen(false);
    router.push(`/follow-up/follow-up-details?id=${encodeURIComponent(id)}`);
  };

  // Footer links: open the follow-up list with the matching filter
  const goToFollowUps = (filter) => {
    setNotificationOpen(false);
    router.push({
      pathname: "/follow-up",
      query: {
        filter,
        page_no: 1,
        items_per_page: 10,
      },
    });
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;

    try {
      await logout().unwrap();
      showToast("User Logout Successfully", "success");
    } catch (error) {
      console.log(error, "Error in handleLogout");
      showToast(error?.data?.message || "Unable to logout", "error");
    } finally {
      Cookies.remove("CRM_USER");
      Cookies.remove("token");
      localStorage.removeItem("UP");
      router.push("/auth/login");
    }
  };

  const urlHandle = (item) => {
    if (item?.type === "lead") {
      return `/leads/leads-details/${item?.id}`;
    }
    if (item?.type === "follow_up") {
      return `/follow-up/follow-up-details?id=${item?.id}`;
    }
    if (item?.type === "quotation") {
      return `/quotations/quotation-detail/${item?.id}`;
    }
    if (item?.type === "deal") {
      return `/crm-deals/${item?.id}`;
    }
    if (item?.type === "customer") {
      return `/crm-deals/${item?.id}`;
    }
    if (item?.type === "employee") {
      return `/manage/employee/employee-details/${item?.id}`;
    }
    return "#";
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
        setNotificationOpen(false);
        setSearchOpen(false);
        setMobileSearchExpanded(false);
      }
    };
    const handleSearchOutsideClick = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchOpen(false);
        setMobileSearchExpanded(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("mousedown", handleSearchOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("mousedown", handleSearchOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);
  console.log(displayCompanyLogoSrc);

  return (
    <>
      <header className={styles.navbar}>
        <Link href={"/"} className={styles.brand}>
          <Image
            className={styles.brandLogo}
            src={displayCompanyLogoSrc}
            alt="Tizz Group"
            width={150}
            height={42}
            priority
            unoptimized
            onError={() => setFailedCompanyLogoSrc(companyLogoSrc)}
          />
        </Link>

        <button
          className={styles.sidebarButton}
          type="button"
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!sidebarCollapsed}
          aria-controls="main-sidebar"
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={onToggleSidebar}
        >
          {sidebarCollapsed ? (
            <TbLayoutSidebarLeftExpand size={24} />
          ) : (
            <TbLayoutSidebarRightExpand size={24} />
          )}
        </button>

        <div
          className={`${styles.searchWrapper} ${
            mobileSearchExpanded ? styles.searchWrapperExpanded : ""
          }`}
          ref={searchRef}
        >
          <div className={styles.search}>
            <label
              className={styles.visuallyHidden}
              htmlFor="global-crm-search"
            >
              Search all CRM records
            </label>
            <input
              id="global-crm-search"
              ref={searchInputRef}
              type="search"
              placeholder="Search leads, quotations, employees..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              onFocus={() => setSearchOpen(true)}
            />
            <button
              className={styles.searchButton}
              type="button"
              aria-label="Search CRM"
              onClick={handleSearchIconClick}
            >
              <FiSearch aria-hidden="true" />
            </button>
          </div>
          {searchOpen && searchTerm.trim() && (
            <div
              className={styles.searchResults}
              id="global-search-results"
              role="region"
              aria-live="polite"
              aria-label="Global search results"
            >
              {searchTerm.trim().length < 2 ? (
                <p className={styles.searchMessage}>
                  Enter at least 2 characters to search.
                </p>
              ) : isWaitingForSearch || isSearchFetching ? (
                <p className={styles.searchMessage}>Searching...</p>
              ) : isSearchError ? (
                <p className={styles.searchMessage}>
                  Search is unavailable. Please try again.
                </p>
              ) : searchGroups.length === 0 ? (
                <p className={styles.searchMessage}>No results found.</p>
              ) : (
                searchGroups.map((group) => (
                  <section className={styles.searchGroup} key={group.type}>
                    <h2 className={styles.searchGroupTitle}>
                      {group.label}
                      <span>{group.count}</span>
                    </h2>
                    {group.items.map((item) => (
                      <Link
                        className={styles.searchResultItem}
                        href={urlHandle(item)}
                        key={`${item.type}-${item.id}`}
                        onClick={() => {
                          setSearchOpen(false);
                          setMobileSearchExpanded(false);
                        }}
                      >
                        <strong>{item.title}</strong>
                        {item.subtitle && <small>{item.subtitle}</small>}
                      </Link>
                    ))}
                  </section>
                ))
              )}
            </div>
          )}
        </div>

        <div className={styles.account}>
          <button
            className={styles.notification}
            type="button"
            aria-label="Notifications"
            title="Notifications"
            onClick={() => setNotificationOpen(true)}
          >
            <FiBell />
            {unreadCount > 0 && (
              <span className={styles.notificationDot}>{unreadCount}</span>
            )}
          </button>

          <div className={styles.profileWrapper} ref={profileRef}>
            <button
              type="button"
              className={styles.profile}
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((o) => !o)}
            >
              <div className={styles.avatar}>
                {avatarSrc && !avatarFailed ? (
                  <img
                    src={avatarSrc}
                    alt={displayName || "Profile"}
                    className={styles.avatarImg}
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  nameInitial
                )}
              </div>
              <div className={styles.profileInfo}>
                <h5 className="text-capitalize m-0">{displayName || "-"}</h5>
                <small className="text-capitalize">
                  {userData?.role || profile?.role_label || "-"}
                </small>
              </div>
              <FiChevronDown
                className={`${styles.profileArrow} ${
                  profileOpen ? styles.arrowOpen : ""
                }`}
              />
            </button>

            <div
              className={`${styles.profileDropdown} ${
                profileOpen ? styles.show : ""
              }`}
            >
              <div className={styles.profileCard}>
                <div className={styles.profilePattern}></div>
                <div className={styles.profileContent}>
                  <div
                    className={`${styles.profileAvatar} ${
                      avatarSrc && !avatarFailed
                        ? styles.profileAvatarPhoto
                        : ""
                    }`}
                  >
                    {avatarSrc && !avatarFailed ? (
                      <img
                        src={avatarSrc}
                        alt={displayName || "Profile"}
                        className={styles.avatarImg}
                      />
                    ) : (
                      <span className="text-capitalize">{nameInitial}</span>
                    )}
                  </div>
                  <h2 className="text-capitalize">
                    {displayName || "-"} (
                    {userData?.role || profile?.role_label || "-"}){" "}
                  </h2>

                  <div className={styles.profileMeta}>
                    <span>ID : {userData?.id || "-"}</span>
                    <span className={styles.adminBadge}>
                      {userData?.status || "-"}
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.profileMenu}>
                <a href="/my-profile">
                  <FiUser />
                  <span>My Profile</span>
                </a>
                <a href="/account-settings">
                  <CiSettings />
                  <span>Settings</span>
                </a>
                <div className={styles.profileDivider}></div>
                <button
                  onClick={handleLogout}
                  className={styles.logout}
                  disabled={isLoggingOut}
                >
                  <MdLogout />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Notification sidebar */}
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
          <div>
            <h3>Notifications</h3>
            <p>{unreadCount} new notifications</p>
          </div>

          <button
            type="button"
            className={styles.notifClose}
            aria-label="Close notifications"
            onClick={() => setNotificationOpen(false)}
          >
            <FiX size={22} />
          </button>
        </div>

        <div className={styles.notifBody}>
          {notifications?.length === 0 ? (
            <p className={styles.notifEmpty}>No notifications</p>
          ) : (
            notifications?.map((item) => (
              <div className={styles.sideNotificationItem} key={item.id}>
                <button
                  type="button"
                  className={`${styles.sideNotification} ${
                    item.unread ? styles.unread : ""
                  }`}
                  onClick={() => handleNotificationClick(item.id)}
                >
                  <div className={styles.sideNotificationTop}>
                    <h4>{item.title}</h4>
                    {item.unread && <span className={styles.sideDot} />}
                  </div>
                  <p>
                    {item.label}
                    {item.status ? ` · ${item.status}` : ""}
                  </p>
                  <small>{item.meta}</small>
                </button>

                <button
                  type="button"
                  className={styles.notifDelete}
                  aria-label="Delete notification"
                  title="Delete"
                  onClick={() => handleNotificationDelete(item.id)}
                >
                  <FiTrash2 />
                </button>
              </div>
            ))
          )}
        </div>

        <div className={styles.notifFooter}>
          <button type="button" onClick={() => goToFollowUps("today")}>
            Today
          </button>
          <button type="button" onClick={() => goToFollowUps("overdue")}>
            Overdue
          </button>
          <button type="button" onClick={() => goToFollowUps("all")}>
            View all
          </button>
        </div>
      </aside>
    </>
  );
};

export default Navbar;
