"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CiSearch } from "react-icons/ci";
import { FiMapPin, FiMoreVertical, FiPlus } from "react-icons/fi";
import { IoSend } from "react-icons/io5";
import styles from "./CrmChats.module.css";
import Cookies from "js-cookie";
import { useDispatch } from "react-redux";
import { apiSlice } from "@/redux/apiSlice";
import { createEcho } from "@/echo";
import {
  useCreateChatMutation,
  useGetAllChatsQuery,
  useLazyGetChatQuery,
  useMarkChatReadMutation,
  usePinChatMutation,
  useSendMessageMutation,
  useSearchUserAndChatQuery,
  useUnpinChatMutation,
} from "@/redux/apis/chatApi";
import { useRouter } from "next/router";
import Link from "next/link";
import Image from "next/image";

const AVATAR_COLORS = [
  "#f59e0b",
  "#8b5cf6",
  "#ef4444",
  "#14b8a6",
  "#3b82f6",
  "#ec4899",
  "#10b981",
];
const MAX_MESSAGE_LENGTH = 5000;
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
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

const isMessageObject = (value) =>
  Boolean(value) &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  (value.id != null ||
    value.message != null ||
    value.text != null ||
    value.attachment_url != null ||
    value.created_at != null);

const extractMessagePayload = (payload) => {
  if (!payload) return null;
  if (isMessageObject(payload.message)) return payload.message;
  if (isMessageObject(payload.data?.message)) return payload.data.message;
  if (isMessageObject(payload.data)) return payload.data;
  if (isMessageObject(payload)) return payload;
  return null;
};

const mergeRealtimeConfig = (base = {}, override = {}) => ({
  ...base,
  ...override,
  key: override.key || base.key,
  cluster: override.cluster || base.cluster,
  forceTLS: override.forceTLS ?? base.forceTLS,
  wsHost: override.wsHost || override.host || base.wsHost || base.host,
  host: override.host || override.wsHost || base.host || base.wsHost,
  wsPort: override.wsPort || base.wsPort,
  wssPort: override.wssPort || base.wssPort,
  event: override.event || base.event,
  auth_endpoint_api:
    override.auth_endpoint_api ||
    override.auth_endpoint ||
    override.authEndpoint ||
    override.auth_path ||
    base.auth_endpoint_api ||
    base.auth_endpoint ||
    base.authEndpoint ||
    base.auth_path,
});

const deriveRealtimeChannel = (
  templateChannel,
  templateChatId,
  targetChatId,
) => {
  if (!templateChannel || templateChatId == null || targetChatId == null) {
    return null;
  }

  const template = String(templateChannel);
  const fromId = String(templateChatId);
  const toId = String(targetChatId);

  if (!fromId || fromId === toId) return template;
  if (!template.includes(fromId)) return null;

  return template.split(fromId).join(toId);
};

const getMutableChatsCollection = (draft) => {
  if (!draft) return null;
  if (Array.isArray(draft)) return draft;

  const candidates = [
    draft?.chats,
    draft?.items,
    draft?.data?.chats,
    draft?.data?.items,
    draft?.data,
    draft?.data?.data?.chats,
    draft?.data?.data?.items,
    draft?.data?.data,
  ];

  return candidates.find((value) => Array.isArray(value)) ?? null;
};

const normalizeMessage = (message) => {
  if (!isMessageObject(message)) {
    return {
      id: `message-${Date.now()}`,
      text: typeof message === "string" ? message : "",
      outgoing: true,
      time: "",
    };
  }

  return {
    ...message,
    id:
      message?.id ??
      message?.created_at ??
      `${message?.sender_id ?? "message"}-${message?.clock ?? message?.time ?? Date.now()}`,
    text: message?.message ?? message?.text ?? "",
    outgoing: Boolean(message?.outgoing ?? message?.mine),
    time: message?.clock ?? message?.time ?? "",
    type: message?.attachment_image ? "image" : message?.type,
    imageUrl: message?.attachment_url ?? message?.imageUrl,
    fileName: message?.attachment_name ?? message?.fileName,
  };
};

const normalizeChat = (chat) => {
  const name = String(chat?.title || chat?.name || "Conversation");
  const unreadCount = Number(chat?.unread_count ?? chat?.unreadCount ?? 0);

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
    unreadCount,
    initials: chat?.initials || getInitials(name),
    color: chat?.color || getAvatarColor(name),
    isPinned: Boolean(chat?.is_pinned ?? chat?.pinned ?? chat?.isPinned),
    messages: getArray(chat?.messages).map(normalizeMessage),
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

const getPresenceStatus = (item) => {
  const status =
    item?.status ||
    item?.presence ||
    item?.presence_status ||
    "";

  return (
    item?.is_online === true ||
    item?.online === true ||
    String(status).toLowerCase() === "online"
  );
};

const getStoredToken = () => {
  const tokenCookie = Cookies.get("token");
  if (!tokenCookie) return "";

  try {
    const parsedToken = JSON.parse(tokenCookie);
    return typeof parsedToken === "string" ? parsedToken : tokenCookie;
  } catch {
    return tokenCookie;
  }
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
  const dispatch = useDispatch();
  const [filter, setFilter] = useState("recent");
  const [search, setSearch] = useState("");
  const [selectedChat, setSelectedChat] = useState(null);
  const [draft, setDraft] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [messageError, setMessageError] = useState("");
  const [isOpeningChat, setIsOpeningChat] = useState(false);
  const [chatActionError, setChatActionError] = useState("");
  const [openChatMenuId, setOpenChatMenuId] = useState(null);
  const [localPinnedStates, setLocalPinnedStates] = useState(() => new Map());
  const [pinningChatId, setPinningChatId] = useState(null);
  const [pinError, setPinError] = useState(null);
  const fileInputRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const selectedChatIdRef = useRef(null);
  const appendMessageToChatRef = useRef(null);
  const applyRealtimeMessageToChatListRef = useRef(null);
  const realtimeSubscriptionsRef = useRef([]);
  const [createChat] = useCreateChatMutation();
  const [getChat] = useLazyGetChatQuery();
  const [markChatRead] = useMarkChatReadMutation();
  const [pinChat] = usePinChatMutation();
  const [unpinChat] = useUnpinChatMutation();
  const [sendMessage, { isLoading: isSendingMessage }] =
    useSendMessageMutation();
  const createRequestRef = useRef(new Set());
  const lastOpenedChatIdRef = useRef(null);
  const pendingSelectionRef = useRef(null);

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
  const employeeIdQuery = Array.isArray(router.query.chatID)
    ? router.query.chatID[0]
    : router.query.chatID;
  const chatIdQuery = Array.isArray(router.query.chatId)
    ? router.query.chatId[0]
    : router.query.chatId;
  const parsedEmployeeId = Number(employeeIdQuery);
  const hasInvalidEmployeeId =
    router.isReady &&
    employeeIdQuery != null &&
    (!Number.isInteger(parsedEmployeeId) || parsedEmployeeId < 0);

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
  const orderedChats = useMemo(
    () =>
      [...chatResults.chats]
        .map((chat) => ({
          ...chat,
          isPinned: localPinnedStates.has(String(chat.id))
            ? localPinnedStates.get(String(chat.id))
            : chat.isPinned,
        }))
        .sort(
          (first, second) => Number(second.isPinned) - Number(first.isPinned),
        ),
    [chatResults.chats, localPinnedStates],
  );

  useEffect(() => {
    if (!router.isReady || employeeIdQuery == null) return;

    if (hasInvalidEmployeeId) return;
    const employeeId = parsedEmployeeId;

    const requestKey = String(employeeId);
    if (createRequestRef.current.has(requestKey)) return;

    createRequestRef.current.add(requestKey);
    pendingSelectionRef.current = `create:${requestKey}`;
    setIsOpeningChat(true);
    setChatActionError("");

    createChat({ employee_id: employeeId })
      .unwrap()
      .then((response) => {
        if (pendingSelectionRef.current !== `create:${requestKey}`) return;

        const chatData = getResponseData(response);
        if (chatData?.id == null) {
          throw new Error("Chat creation returned no chat ID.");
        }

        const chat = normalizeChat(chatData);
        lastOpenedChatIdRef.current = String(chat.id);
        createRequestRef.current.delete(requestKey);
        setDraft("");
        setSelectedFile(null);
        setMessageError("");
        if (fileInputRef.current) fileInputRef.current.value = "";
        setSelectedChat(chat);
        setIsOpeningChat(false);

        const query = { ...router.query, chatId: chat.id };
        delete query.chatID;
        router.replace({ pathname: router.pathname, query }, undefined, {
          shallow: true,
        });
      })
      .catch((error) => {
        createRequestRef.current.delete(requestKey);
        if (pendingSelectionRef.current !== `create:${requestKey}`) return;

        setIsOpeningChat(false);
        setChatActionError(
          error?.data?.message || error?.message || "Unable to create chat.",
        );
        const query = { ...router.query };
        delete query.chatID;
        router.replace({ pathname: router.pathname, query }, undefined, {
          shallow: true,
        });
      });
  }, [
    createChat,
    employeeIdQuery,
    hasInvalidEmployeeId,
    parsedEmployeeId,
    router,
  ]);

  useEffect(() => {
    if (!router.isReady || employeeIdQuery != null || chatIdQuery == null) {
      return;
    }

    const requestKey = String(chatIdQuery);
    if (lastOpenedChatIdRef.current === requestKey) return;

    pendingSelectionRef.current = `open:${requestKey}`;
    lastOpenedChatIdRef.current = requestKey;
    setIsOpeningChat(true);
    setChatActionError("");

    getChat(chatIdQuery)
      .unwrap()
      .then((response) => {
        if (pendingSelectionRef.current !== `open:${requestKey}`) return;

        const chatData = getResponseData(response);
        if (chatData?.id == null) {
          throw new Error("Chat lookup returned no chat ID.");
        }

        setDraft("");
        setSelectedFile(null);
        setMessageError("");
        if (fileInputRef.current) fileInputRef.current.value = "";
        setSelectedChat(normalizeChat(chatData));
        setIsOpeningChat(false);
        markChatRead(chatIdQuery)
          .unwrap()
          .catch((error) => {
            if (pendingSelectionRef.current !== `open:${requestKey}`) return;
            setChatActionError(
              error?.data?.message ||
                error?.message ||
                "Unable to mark chat as read.",
            );
          });
      })
      .catch((error) => {
        if (pendingSelectionRef.current !== `open:${requestKey}`) return;

        lastOpenedChatIdRef.current = null;
        setIsOpeningChat(false);
        setChatActionError(
          error?.data?.message || error?.message || "Unable to open chat.",
        );
      });
  }, [chatIdQuery, employeeIdQuery, getChat, markChatRead, router]);

  const selectedChatId = selectedChat?.id;
  const presenceStatus =
    selectedChat?.status ||
    selectedChat?.presence ||
    selectedChat?.presence_status ||
    "";
  const isOnline =
    selectedChat?.is_online === true ||
    selectedChat?.online === true ||
    String(presenceStatus).toLowerCase() === "online";
  const statusLabel = isOnline
    ? "Online"
    : presenceStatus || selectedChat?.kind || "Offline";
  const realtimeToken = getStoredToken();
  const selectedRealtime = selectedChat?.realtime;
  const selectedRealtimeChatId = selectedChat?.id;
  const realtimeSubscriptions = useMemo(() => {
    const responseData = getResponseData(allChatsData);
    const listChats = getArray(
      responseData?.chats ?? responseData?.items ?? responseData,
    );
    const sharedRealtime =
      (selectedRealtime?.key && selectedRealtime) ||
      (responseData?.realtime?.key && responseData.realtime) ||
      listChats.find((chat) => chat?.realtime?.key)?.realtime ||
      null;

    if (!sharedRealtime?.key) {
      return [];
    }

    const channels = new Map();
    const addSubscription = (chatId, realtime) => {
      if (!realtime?.channel) return;

      const mergedRealtime = mergeRealtimeConfig(sharedRealtime, realtime);
      if (!mergedRealtime?.key || channels.has(mergedRealtime.channel)) return;

      channels.set(mergedRealtime.channel, {
        chatId: chatId ?? null,
        realtime: mergedRealtime,
      });
    };

    addSubscription(null, responseData?.realtime);
    addSubscription(selectedRealtimeChatId, selectedRealtime);

    const channelTemplate =
      selectedRealtime?.channel && selectedRealtimeChatId != null
        ? {
            channel: selectedRealtime.channel,
            chatId: selectedRealtimeChatId,
            realtime: selectedRealtime,
          }
        : listChats
            .map((chat) => ({
              channel: chat?.realtime?.channel,
              chatId: chat?.id ?? chat?.chat_id,
              realtime: chat?.realtime,
            }))
            .find((item) => item.channel && item.chatId != null) || null;

    listChats.forEach((chat) => {
      const chatId = chat?.id ?? chat?.chat_id;

      if (chat?.realtime?.channel) {
        addSubscription(chatId, chat.realtime);
        return;
      }

      if (!channelTemplate || chatId == null) return;

      const derivedChannel = deriveRealtimeChannel(
        channelTemplate.channel,
        channelTemplate.chatId,
        chatId,
      );

      if (!derivedChannel) return;

      addSubscription(chatId, {
        ...mergeRealtimeConfig(sharedRealtime, channelTemplate.realtime),
        channel: derivedChannel,
      });
    });

    return Array.from(channels.values()).sort((first, second) =>
      String(first.realtime.channel).localeCompare(
        String(second.realtime.channel),
      ),
    );
  }, [allChatsData, selectedRealtime, selectedRealtimeChatId]);
  const realtimeSubscriptionSignature = JSON.stringify(
    realtimeSubscriptions.map(({ chatId, realtime }) => ({
      chatId,
      channel: realtime?.channel,
      event: realtime?.event || "message.sent",
      key: realtime?.key,
      cluster: realtime?.cluster || null,
      wsHost: realtime?.wsHost || realtime?.host || null,
    })),
  );

  const appendMessageToChat = (chatId, nextMessage) => {
    const message = normalizeMessage(nextMessage);

    setSelectedChat((currentChat) => {
      if (!currentChat || String(currentChat.id) !== String(chatId)) {
        return currentChat;
      }

      const messages = getArray(currentChat.messages);
      const existingMessageIndex = messages.findIndex(
        (item) => String(item?.id) === String(message.id),
      );
      if (existingMessageIndex !== -1) {
        const existingMessage = messages[existingMessageIndex];
        if (!message.outgoing || existingMessage.outgoing) return currentChat;

        const updatedMessages = [...messages];
        updatedMessages[existingMessageIndex] = {
          ...existingMessage,
          ...message,
          mine: true,
          outgoing: true,
        };
        return { ...currentChat, messages: updatedMessages };
      }

      return {
        ...currentChat,
        messages: [...messages, message],
        preview: message.text || message.fileName || currentChat.preview,
        time: message.time || currentChat.time,
        unread: false,
      };
    });
  };

  const applyRealtimeMessageToChatList = (eventChatId, eventMessage) => {
    if (eventChatId == null || !eventMessage) return false;

    const message = normalizeMessage(eventMessage);
    const preview = message.text || message.fileName || "";
    const time = message.time || "";
    const isSelected =
      selectedChatIdRef.current != null &&
      String(eventChatId) === String(selectedChatIdRef.current);
    const isOutgoing = Boolean(message.outgoing || message.mine);
    let found = false;

    dispatch(
      apiSlice.util.updateQueryData("getAllChats", undefined, (draft) => {
        const chats = getMutableChatsCollection(draft);
        if (!chats) return;

        const index = chats.findIndex(
          (chat) => String(chat?.id ?? chat?.chat_id) === String(eventChatId),
        );
        if (index === -1) return;

        found = true;
        const chat = chats[index];
        const currentUnread = Number(
          chat?.unread_count ?? chat?.unreadCount ?? 0,
        );
        const nextUnread = isSelected
          ? 0
          : isOutgoing
            ? currentUnread
            : currentUnread + 1;
        const updatedChat = {
          ...chat,
          last_message: {
            ...(typeof chat?.last_message === "object" && chat.last_message
              ? chat.last_message
              : {}),
            message: preview || chat?.last_message?.message,
            text: preview || chat?.last_message?.text,
          },
          preview: preview || chat?.preview,
          message: preview || chat?.message,
          last_message_time: time || chat?.last_message_time,
          time: time || chat?.time,
          updated_at: time || chat?.updated_at,
          unread_count: nextUnread,
          unreadCount: nextUnread,
          unread: nextUnread > 0,
        };

        chats.splice(index, 1);

        const isPinned = Boolean(
          updatedChat?.is_pinned ?? updatedChat?.pinned ?? updatedChat?.isPinned,
        );

        if (isPinned) {
          chats.unshift(updatedChat);
          return;
        }

        const insertAt = chats.findIndex(
          (item) =>
            !Boolean(item?.is_pinned ?? item?.pinned ?? item?.isPinned),
        );
        chats.splice(insertAt === -1 ? chats.length : insertAt, 0, updatedChat);
      }),
    );

    return found;
  };

  selectedChatIdRef.current = selectedChatId;
  appendMessageToChatRef.current = appendMessageToChat;
  applyRealtimeMessageToChatListRef.current = applyRealtimeMessageToChatList;
  realtimeSubscriptionsRef.current = realtimeSubscriptions;

  useEffect(() => {
    const frameId = window.requestAnimationFrame(() => {
      const container = messagesContainerRef.current;
      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
      }
    });

    return () => window.cancelAnimationFrame(frameId);
  }, [selectedChat?.messages]);

  useEffect(() => {
    const subscriptions = realtimeSubscriptionsRef.current.filter(
      ({ realtime }) => realtime?.channel && realtime?.key,
    );

    console.log("[echo effect]", {
      selectedChatId: selectedChatIdRef.current,
      channelCount: subscriptions.length,
      hasToken: Boolean(realtimeToken),
    });

    if (subscriptions.length === 0) {
      console.warn("[echo skip] no realtime channels in chat data");
      return undefined;
    }

    if (!realtimeToken) {
      console.warn("[echo skip] missing auth token");
      return undefined;
    }

    let disposed = false;
    let echo;
    const channelNames = [];

    try {
      echo = createEcho(realtimeToken, subscriptions[0].realtime);

      const pusher = echo.connector?.pusher;
      if (pusher?.connection) {
        pusher.connection.bind("state_change", (states) => {
          console.log(
            "[pusher state]",
            states?.previous,
            "->",
            states?.current,
          );
        });
        pusher.connection.bind("connected", () => {
          console.log("[pusher connected]", pusher.connection.socket_id);
        });
        pusher.connection.bind("error", (err) => {
          console.error("[pusher connection error]", err);
        });
      }

      subscriptions.forEach(({ chatId, realtime }) => {
        const channelName = String(realtime.channel).replace(/^private-/, "");
        const eventNames = Array.from(
          new Set(
            [realtime.event, "message.sent"]
              .filter(Boolean)
              .map((name) =>
                String(name).startsWith(".") ? String(name) : `.${name}`,
              ),
          ),
        );
        const channel = echo.private(channelName);
        channelNames.push(channelName);
        console.log("[echo subscribe]", { channelName, eventNames, chatId });

        channel.subscribed(() => {
          console.log("[echo subscribed]", channelName);
          if (!disposed) {
            setChatActionError((current) =>
              current === "Chat realtime subscription failed." ||
              current === "Chat list realtime subscription failed."
                ? ""
                : current,
            );
          }
        });

        channel.error((err) => {
          console.error("[echo subscription error]", channelName, err);
          if (!disposed) {
            setChatActionError("Chat list realtime subscription failed.");
          }
        });

        const handleRealtimeMessage = (payload) => {
          console.log("[pusher event]", { channelName, chatId, payload });

          const eventMessage = extractMessagePayload(payload);
          const eventChatId =
            chatId ??
            payload?.chat_id ??
            payload?.chatId ??
            payload?.data?.chat_id ??
            payload?.data?.chatId ??
            eventMessage?.chat_id ??
            eventMessage?.chatId;

          if (!eventMessage || eventChatId == null) {
            dispatch(apiSlice.util.invalidateTags(["chats"]));
            return;
          }

          const listUpdated = applyRealtimeMessageToChatListRef.current?.(
            eventChatId,
            eventMessage,
          );

          if (!listUpdated) {
            dispatch(apiSlice.util.invalidateTags(["chats"]));
          }

          const openChatId = selectedChatIdRef.current;
          if (
            openChatId != null &&
            String(eventChatId) === String(openChatId)
          ) {
            appendMessageToChatRef.current?.(openChatId, eventMessage);
          }
        };

        eventNames.forEach((eventName) => {
          channel.listen(eventName, handleRealtimeMessage);
        });
      });
    } catch (error) {
      console.error("[echo setup error]", error);
    }

    return () => {
      disposed = true;
      if (echo) {
        try {
          channelNames.forEach((channelName) => {
            console.log("[echo leave]", channelName);
            echo.leave(channelName);
          });
          echo.disconnect();
        } catch (error) {
          console.error("[echo cleanup error]", error);
        }
      }
    };
  }, [dispatch, realtimeSubscriptionSignature, realtimeToken]);

  const visibleChatError =
    (hasInvalidEmployeeId
      ? "The chat employee ID in the URL is invalid."
      : "") ||
    chatActionError ||
    (selectedChat?.realtime && !realtimeToken
      ? "Your login token is missing. Please sign in again."
      : "");

  const resetComposer = () => {
    setDraft("");
    setSelectedFile(null);
    setMessageError("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0] ?? null;
    if (file && file.size > MAX_ATTACHMENT_SIZE) {
      setSelectedFile(null);
      setMessageError("Attachments must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    setMessageError("");
  };

  const handlePinToggle = async (chat) => {
    const chatId = String(chat.id);
    setPinningChatId(chatId);
    setPinError(null);

    try {
      if (chat.isPinned) {
        await unpinChat(chat.id).unwrap();
      } else {
        await pinChat(chat.id).unwrap();
      }
      setLocalPinnedStates((currentStates) => {
        const nextStates = new Map(currentStates);
        nextStates.set(chatId, !chat.isPinned);
        return nextStates;
      });
      setOpenChatMenuId(null);
    } catch (error) {
      setPinError({
        chatId,
        message:
          error?.data?.message || error?.message || "Unable to pin chat.",
      });
    } finally {
      setPinningChatId(null);
    }
  };

  const handleSend = async (event) => {
    event.preventDefault();

    const message = draft.trim();
    if (!message && !selectedFile) {
      setMessageError("Enter a message or attach a file.");
      return;
    }
    if (message.length > MAX_MESSAGE_LENGTH) {
      setMessageError("Messages must be 5000 characters or fewer.");
      return;
    }
    if (selectedFile && selectedFile.size > MAX_ATTACHMENT_SIZE) {
      setMessageError("Attachments must be 1 MB or smaller.");
      return;
    }

    setMessageError("");
    try {
      const response = await sendMessage({
        id: selectedChat.id,
        message,
        attachment: selectedFile,
      }).unwrap();
      const responseData = getResponseData(response);
      const sentPayload = extractMessagePayload(responseData) ||
        extractMessagePayload(response) || {
          message,
          mine: true,
          clock: new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          }),
          attachment_name: selectedFile?.name,
        };

      appendMessageToChat(
        selectedChat.id,
        normalizeMessage({
          ...sentPayload,
          mine: sentPayload?.mine ?? true,
          outgoing: true,
        }),
      );
      setDraft("");
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (error) {
      setMessageError(
        error?.data?.message || error?.message || "Unable to send message.",
      );
    }
  };

  const renderMessages = () => {
    let previousDay = null;

    return getArray(selectedChat?.messages).map((item) => {
      if (!item) return null;

      if (item.type === "date") {
        previousDay = item.label;
        return (
          <div key={item.id} className={styles.dateDivider}>
            <span>{item.label}</span>
          </div>
        );
      }

      const dayLabel = item.day ?? item.day_label;
      const showDayDivider = Boolean(dayLabel && dayLabel !== previousDay);
      if (dayLabel) previousDay = dayLabel;

      return (
        <React.Fragment key={item.id}>
          {showDayDivider && (
            <div className={styles.dateDivider}>
              <span>{dayLabel}</span>
            </div>
          )}
          <div
            className={`${styles.bubbleRow} ${
              item.outgoing ? styles.outgoing : styles.incoming
            }`}
          >
            <div className={styles.messageContent}>
              <div
                className={`${styles.bubble} ${
                  item.outgoing ? styles.bubbleOutgoing : styles.bubbleIncoming
                }`}
              >
                {item.imageUrl && item.type === "image" ? (
                  <Link
                    href={item.imageUrl || "#"}
                    className={styles.imgUrlWrapper}
                    target="_blank"
                  >
                    <Image
                      src={item.imageUrl}
                      alt={item.fileName || ""}
                      width={800}
                      height={800}
                    />
                  </Link>
                ) : item.imageUrl ? (
                 <Link
                    href={item.imageUrl || "#"}
                    className={styles.imgUrlWrapper}
                    target="_blank"
                  >
                    <Image
                      src={item.imageUrl}
                      alt={item.fileName || ""}
                      width={800}
                      height={800}
                    />
                  </Link>
                ) : null}
                {item.text && <p className={styles.bubbleText}>{item.text}</p>}
              </div>
              <span className={styles.bubbleTime}>{item.time}</span>
            </div>
          </div>
        </React.Fragment>
      );
    });
  };

  return (
    <div className={styles.chatPage}>
      <div className={styles.chatShell}>
        <aside className={styles.sidebar}>
          <h1 className={styles.title}>CRM Chat</h1>

          <div className={styles.searchWrap}>
            <CiSearch className={styles.searchIcon} aria-hidden="true" />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search message..."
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
                        pendingSelectionRef.current = `create:${Number(user.id)}`;
                        resetComposer();
                        setSelectedChat(null);
                        setIsOpeningChat(true);
                        setChatActionError("");
                        const query = {
                          ...router.query,
                          chatID: user.id,
                        };
                        delete query.chatId;
                        router.push({
                          pathname: router.pathname,
                          query,
                        });
                      }}
                    >
                      <span className={styles.chatAvatarWrap}>
                        <Avatar
                          name={user?.name}
                          initials={user?.initials}
                          color={user?.color}
                        />
                        {getPresenceStatus(user) && (
                          <span
                            className={styles.chatPresenceDot}
                            aria-label="Online"
                          />
                        )}
                      </span>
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

            {search.trim() && chatResults.chats.length > 0 && (
              <li className={styles.sectionLabel}>MESSAGES</li>
            )}
            {orderedChats.map((chat, index) => {
              const chatId = String(chat.id);
              const isMenuOpen = openChatMenuId === chatId;
              const startsSection =
                !search.trim() &&
                (index === 0 ||
                  orderedChats[index - 1].isPinned !== chat.isPinned);

              return (
                <React.Fragment key={`chat-${chat?.id}`}>
                  {startsSection && (
                    <li className={styles.sectionLabel}>
                      {chat.isPinned ? "PINNED" : "ALL MESSAGES"}
                    </li>
                  )}
                  <li
                    className={`${styles.chatListEntry} ${
                      selectedChat?.type === "chat" &&
                      String(selectedChat?.id) === chatId
                        ? styles.chatItemActive
                        : ""
                    }`}
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget)) {
                        setOpenChatMenuId(null);
                      }
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setOpenChatMenuId(null);
                    }}
                  >
                    <div className={styles.chatListRow}>
                      <button
                        type="button"
                        className={`${styles.chatItem} ${styles.chatResult} `}
                        onClick={() => {
                          pendingSelectionRef.current = `open:${chat.id}`;
                          if (String(selectedChat?.id) !== chatId) {
                            resetComposer();
                            setSelectedChat(null);
                            setIsOpeningChat(true);
                          } else {
                            setIsOpeningChat(false);
                          }
                          setChatActionError("");
                          setOpenChatMenuId(null);
                          const query = {
                            ...router.query,
                            chatId: chat.id,
                          };
                          delete query.chatID;
                          router.push({
                            pathname: router.pathname,
                            query,
                          });
                        }}
                      >
                          <span className={styles.chatAvatarWrap}>
                            <Avatar
                              name={chat?.name}
                              initials={chat?.initials}
                              color={chat?.color}
                            />
                            {getPresenceStatus(chat) && (
                              <span
                                className={styles.chatPresenceDot}
                                aria-label="Online"
                              />
                            )}
                          </span>
                        <span className={styles.chatMeta}>
                          <span className={styles.chatTopRow}>
                            <span className={styles.chatName}>
                              {chat?.name}
                            </span>
                            <span className={styles.chatTime}>
                              {chat?.time}
                            </span>
                          </span>
                          <span className={styles.chatPreview}>
                            {chat?.preview}
                          </span>
                        </span>
                        {chat?.isPinned && (
                          <FiMapPin
                            className={styles.pinnedIcon}
                            aria-label="Pinned chat"
                          />
                        )}
                        {chat?.unreadCount > 0 ? (
                          <span className={styles.unreadCount}>
                            {chat.unreadCount}
                          </span>
                        ) : chat?.unread ? (
                          <span className={styles.unreadDot} />
                        ) : null}
                      </button>
                      <button
                        type="button"
                        className={styles.chatMenuTrigger}
                        aria-label={`Options for ${chat.name}`}
                        aria-haspopup="menu"
                        aria-expanded={isMenuOpen}
                        onClick={() => {
                          setPinError(null);
                          setOpenChatMenuId(isMenuOpen ? null : chatId);
                        }}
                      >
                        <FiMoreVertical aria-hidden="true" />
                      </button>
                    </div>
                    {isMenuOpen && (
                      <div className={styles.chatMenu} role="menu">
                        <button
                          type="button"
                          className={styles.chatMenuItem}
                          role="menuitem"
                          disabled={pinningChatId === chatId}
                          onClick={() => handlePinToggle(chat)}
                        >
                          <FiMapPin aria-hidden="true" />
                          {pinningChatId === chatId
                            ? chat.isPinned
                              ? "Unpinning..."
                              : "Pinning..."
                            : chat.isPinned
                              ? "Unpin chat"
                              : "Pin chat"}
                        </button>
                        {pinError?.chatId === chatId && (
                          <p className={styles.pinError} role="alert">
                            {pinError.message}
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                </React.Fragment>
              );
            })}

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
          {isOpeningChat ? (
            <div className={styles.emptyState}>
              <h2>Opening conversation...</h2>
            </div>
          ) : !selectedChat ? (
            <div className={styles.emptyState}>
              <h2>
                {visibleChatError
                  ? "Unable to open chat"
                  : "Select a conversation"}
              </h2>
              <p>{visibleChatError || "Search a user to start a new chat."}</p>
            </div>
          ) : (
            <>
              {visibleChatError && <p role="alert">{visibleChatError}</p>}
              <header className={styles.panelHeader}>
                <div className={styles.panelContact}>
                  <div className={styles.panelAvatarWrap}>
                    <Avatar
                      name={selectedChat.name}
                      initials={selectedChat.initials}
                      color={selectedChat.color}
                      size="lg"
                    />
                    <span
                      className={`${styles.presenceDot} ${
                        isOnline ? styles.presenceOnline : styles.presenceOffline
                      }`}
                      aria-label={isOnline ? "Online" : "Offline"}
                    />
                  </div>
                  <div>
                    <h2 className={styles.panelName}>{selectedChat?.name}</h2>
                    <p
                      className={`${styles.panelSub} ${
                        isOnline ? styles.panelSubOnline : ""
                      }`}
                    >
                      {statusLabel}
                    </p>
                  </div>
                </div>
              </header>

              <div ref={messagesContainerRef} className={styles.messages}>
                {renderMessages()}
              </div>

              {messageError && (
                <p className={styles.messageError} role="alert">
                  {messageError}
                </p>
              )}
              <form className={styles.composer} onSubmit={handleSend}>
                <input
                  ref={fileInputRef}
                  type="file"
                  className={styles.fileInput}
                  aria-label="Choose attachment"
                  onChange={handleFileChange}
                />
                {selectedFile && (
                  <div className={styles.attachmentPreview}>
                    <span>{selectedFile.name}</span>
                    <button
                      type="button"
                      className={styles.removeAttachment}
                      aria-label="Remove attachment"
                      onClick={() => {
                        setSelectedFile(null);
                        setMessageError("");
                        if (fileInputRef.current) {
                          fileInputRef.current.value = "";
                        }
                      }}
                    >
                      Remove
                    </button>
                  </div>
                )}
                <div className={styles.composerRow}>
                  <button
                    type="button"
                    className={styles.attachBtn}
                    aria-label="Attach file"
                    disabled={isSendingMessage}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <FiPlus />
                  </button>
                  <input
                    type="text"
                    className={styles.messageInput}
                    placeholder="Type a message"
                    value={draft}
                    maxLength={MAX_MESSAGE_LENGTH}
                    disabled={isSendingMessage}
                    onChange={(e) => {
                      setDraft(e.target.value);
                      setMessageError("");
                    }}
                  />
                  <button
                    type="submit"
                    className={styles.sendBtn}
                    aria-label="Send message"
                    disabled={
                      (!draft.trim() && !selectedFile) || isSendingMessage
                    }
                  >
                    <IoSend />
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
};

export default CrmChats;
