import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { FiSearch, FiChevronDown, FiUser } from "react-icons/fi";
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
import { useGlobalSearchQuery } from "@/redux/apis/globalSearchApi";
import Link from "next/link";
import NotificationSidebar from "./NotificationSidebar";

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

const Navbar = ({ sidebarCollapsed, onToggleSidebar }) => {
  const { showToast } = useToast();
  const router = useRouter();
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchExpanded, setMobileSearchExpanded] = useState(false);
  const searchRef = useRef(null);
  const searchInputRef = useRef(null);
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();

  const userCookie = useSyncExternalStore(
    subscribeToUserCookie,
    getUserCookieSnapshot,
    getServerUserCookieSnapshot,
  );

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
          <NotificationSidebar userCookie={userCookie} />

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
    </>
  );
};

export default Navbar;
