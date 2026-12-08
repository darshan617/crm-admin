"use client";

import React, { useMemo, useState } from "react";
import { CiSearch } from "react-icons/ci";
import { FiPaperclip } from "react-icons/fi";
import { IoSend } from "react-icons/io5";
import styles from "./CrmChats.module.css";
import {
  useGetAllChatsQuery,
  useSearchUserAndChatQuery,
} from "@/redux/apis/chatApi";
import { useRouter } from "next/router";

const AVATAR_COLORS = [
  "#f59e0b",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
  "#3b82f6",
  "#ec4899",
  "#10b981",
];

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");

const getAvatarColor = (name = "") => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

const getResponseData = (response) =>
  response?.data?.data ?? response?.data ?? response ?? {};

const getArray = (value) => (Array.isArray(value) ? value : []);

const normalizeChat = (chat) => {
  const name = String(chat?.title || chat?.name || "Conversation");
  const unreadCount = Number(chat?.unread_count ?? 0);

  return {
    ...chat,
    id: chat?.id ?? chat?.chat_id,
    type: "chat",
    name,
    kind: chat?.kind || "Direct",
    preview:
      chat?.preview ??
      chat?.last_message?.message ??
      chat?.last_message?.text ??
      (typeof chat?.last_message === "string"
        ? chat.last_message
        : (chat?.message ?? "")),
    time: chat?.time || chat?.last_message_time || chat?.updated_at || "",
    unread: Boolean(chat?.unread ?? unreadCount > 0),
    initials: chat?.initials || getInitials(name),
    color: chat?.color || getAvatarColor(name),
  };
};

const normalizeUser = (user) => {
  const name = String(user?.name || user?.title || "User");

  return {
    ...user,
    id: user?.id ?? user?.employee_id,
    type: "user",
    name,
    subtitle: user?.role_label || user?.role || user?.email || "",
    preview: user?.email || user?.role_label || user?.role || "",
    time: "",
    unread: false,
    kind: "Direct",
    initials: user?.initials || getInitials(name),
    color: user?.color || getAvatarColor(name),
  };
};

const Avatar = ({ name, initials, color, size = "md" }) => (
  <span
    className={`${styles.avatar} ${size === "lg" ? styles.avatarLg : ""}`}
    style={{ backgroundColor: color || getAvatarColor(name) }}
    aria-hidden="true"
  >
    {initials || getInitials(name)}
  </span>
);

const CrmChats = () => {
  const router = useRouter();
  const [filter, setFilter] = useState("recent");
  const [search, setSearch] = useState("");
  const [selectedChat, setSelectedChat] = useState(null);
  const [draft, setDraft] = useState("");

  const {
    data: allChatsData,
    isLoading: isChatsLoading,
    isError: isChatsError,
  } = useGetAllChatsQuery();
  const {
    currentData: searchData,
    isFetching: isSearchLoading,
    isError: isSearchError,
  } = useSearchUserAndChatQuery(
    {
      query: search.trim(),
      limit: 50,
    },
    {
      skip: !search?.trim(),
    },
  );

  const chatResults = useMemo(() => {
    const responseData = getResponseData(
      search.trim() ? searchData : allChatsData,
    );
    const chats = getArray(
      responseData?.chats ?? responseData?.items ?? responseData,
    ).map(normalizeChat);
    const users = search.trim()
      ? getArray(responseData?.users).map(normalizeUser)
      : [];
    const filteredChats =
      filter === "unread" ? chats.filter((chat) => chat.unread) : chats;

    return { chats: filteredChats, users };
  }, [allChatsData, filter, search, searchData]);

  const handleSend = (event) => {
    event.preventDefault();
    if (!draft.trim()) return;
    setDraft("");
  };

  return (
    <div className="content">
      <div className={styles.chatShell}>
        <aside className={styles.sidebar}>
          <h1 className={styles.title}>CRM Chat</h1>

          <div className={styles.searchWrap}>
            <CiSearch className={styles.searchIcon} aria-hidden="true" />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search user..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className={styles.tabs}>
            <button
              type="button"
              className={`${styles.tab} ${
                filter === "recent" ? styles.tabActive : ""
              }`}
              onClick={() => setFilter("recent")}
            >
              Recent
            </button>
            <button
              type="button"
              className={`${styles.tab} ${
                filter === "unread" ? styles.tabActive : ""
              }`}
              onClick={() => setFilter("unread")}
            >
              Unread
            </button>
          </div>

          <ul className={styles.chatList}>
            {chatResults.users.length > 0 && (
              <>
                <li className={`${styles.sectionLabel} ${styles.peopleLabel}`}>
                  PEOPLE
                </li>
                {chatResults.users.map((user) => (
                  <li key={`user-${user?.id}`}>
                    <button
                      type="button"
                      className={`${styles.chatItem} ${styles.chatResult} ${
                        selectedChat?.type === "user" &&
                        selectedChat?.id === user?.id
                          ? styles.chatItemActive
                          : ""
                      }`}
                      onClick={() => {
                        setSelectedChat(user);
                        router.push({
                          pathname: router.pathname,
                          query: {
                            ...router.query,
                            chatId: selectedChat?.id,
                          },
                        });
                      }}
                    >
                      <Avatar
                        name={user?.name}
                        initials={user?.initials}
                        color={user?.color}
                      />
                      <span className={styles.chatMeta}>
                        <span className={styles.chatTopRow}>
                          <span className={styles.chatName}>{user?.name}</span>
                        </span>
                        <span className={styles.chatPreview}>
                          {user?.subtitle}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </>
            )}

            {(chatResults.chats.length > 0 || !search.trim()) && (
              <li className={styles.sectionLabel}>MESSAGES</li>
            )}
            {chatResults.chats.map((chat) => (
              <li key={`chat-${chat?.id}`}>
                <button
                  type="button"
                  className={`${styles.chatItem} ${styles.chatResult} ${
                    selectedChat?.type === "chat" &&
                    selectedChat?.id === chat?.id
                      ? styles.chatItemActive
                      : ""
                  }`}
                  onClick={() => {
                    setSelectedChat(chat);
                    router.push({
                      pathname: router.pathname,
                      query: {
                        ...router.query,
                        chatId: selectedChat?.id,
                      },
                    });
                  }}
                >
                  <Avatar
                    name={chat?.name}
                    initials={chat?.initials}
                    color={chat?.color}
                  />
                  <span className={styles.chatMeta}>
                    <span className={styles.chatTopRow}>
                      <span className={styles.chatName}>{chat?.name}</span>
                      <span className={styles.chatTime}>{chat?.time}</span>
                    </span>
                    <span className={styles.chatPreview}>{chat?.preview}</span>
                  </span>
                  {chat?.unread && <span className={styles.unreadDot} />}
                </button>
              </li>
            ))}

            {isChatsLoading && !search.trim() && (
              <li className={styles.emptyList}>Loading conversations...</li>
            )}
            {isSearchLoading && search.trim() && (
              <li className={styles.emptyList}>Searching...</li>
            )}
            {(isChatsError && !search.trim()) ||
            (isSearchError && search.trim()) ? (
              <li className={styles.emptyList}>Unable to load chats.</li>
            ) : null}
            {!isChatsLoading &&
              !isSearchLoading &&
              !isChatsError &&
              !isSearchError &&
              chatResults.chats.length === 0 &&
              chatResults.users.length === 0 && (
                <li className={styles.emptyList}>
                  {search.trim() ? "No results found" : "No conversations"}
                </li>
              )}
          </ul>
        </aside>

        <section className={styles.panel}>
          {!selectedChat ? (
            <div className={styles.emptyState}>
              <h2>Select a conversation</h2>
              <p>Search a user to start a new chat.</p>
            </div>
          ) : (
            <>
              <header className={styles.panelHeader}>
                <Avatar
                  name={selectedChat.name}
                  initials={selectedChat.initials}
                  color={selectedChat.color}
                  size="lg"
                />
                <div>
                  <h2 className={styles.panelName}>{selectedChat?.name}</h2>
                  <p className={styles.panelSub}>{selectedChat?.kind}</p>
                </div>
              </header>

              <div className={styles.messages}>
                {(selectedChat?.messages || []).map((item) => {
                  if (!item) return null;

                  if (item?.type === "date") {
                    return (
                      <div key={item?.id} className={styles.dateDivider}>
                        <span>{item?.label}</span>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={item?.id}
                      className={`${styles.bubbleRow} ${
                        item?.outgoing ? styles.outgoing : styles.incoming
                      }`}
                    >
                      <div
                        className={`${styles.bubble} ${
                          item?.outgoing
                            ? styles.bubbleOutgoing
                            : styles.bubbleIncoming
                        }`}
                      >
                        {item?.type === "image" ? (
                          <div className={styles.imageMessage}>
                            <img
                              src={item?.imageUrl}
                              alt={item?.fileName || ""}
                            />
                            <p className={styles.fileName}>{item?.fileName}</p>
                          </div>
                        ) : (
                          <p className={styles.bubbleText}>{item?.text}</p>
                        )}
                        <span className={styles.bubbleTime}>{item?.time}</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form className={styles.composer} onSubmit={handleSend}>
                <button
                  type="button"
                  className={styles.attachBtn}
                  aria-label="Attach file"
                >
                  <FiPaperclip />
                </button>
                <input
                  type="text"
                  className={styles.messageInput}
                  placeholder="Type a message"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <button
                  type="submit"
                  className={styles.sendBtn}
                  aria-label="Send message"
                  disabled={!draft.trim()}
                >
                  <IoSend />
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default CrmChats;
