import { apiSlice } from "../apiSlice";

const chatApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    createChat: builder.mutation({
      query: (body) => ({
        url: "/chat/create",
        method: "POST",
        body,
      }),
      invalidatesTags: ["chats"],
    }),
    getAllChats: builder.query({
      query: () => ({
        url: "/chat",
        method: "GET",
      }),
      providesTags: ["chats"],
    }),
    getChat: builder.query({
      query: (id) => ({
        url: `/chat/${id}`,
        method: "GET",
      }),
      providesTags: ["chats"],
    }),
    pinChat: builder.mutation({
      query: (id) => ({
        url: `/chat/${id}/pin`,
        method: "POST",
      }),
      invalidatesTags: ["chats"],
    }),
    unpinChat: builder.mutation({
      query: (id) => ({
        url: `/chat/${id}/pin`,
        method: "DELETE",
      }),
      invalidatesTags: ["chats"],
    }),
    sendMessage: builder.mutation({
      query: ({ id, message, attachment }) => {
        const url = `/chat/${id}/message`;

        if (!attachment) {
          return {
            url,
            method: "POST",
            body: { message },
          };
        }

        const body = new FormData();
        if (message) body.append("message", message);
        body.append("attachment", attachment);

        return {
          url,
          method: "POST",
          body,
        };
      },
      invalidatesTags: ["chats"],
    }),
    sendReply: builder.mutation({
      query: ({ id, message, replyToId, attachment }) => {
        if (!attachment) {
          return {
            url: `/chat/${id}/reply`,
            method: "POST",
            body: { message, reply_to_id: replyToId },
          };
        }

        const body = new FormData();
        if (message) body.append("message", message);
        body.append("reply_to_id", String(replyToId));
        body.append("attachment", attachment);

        return {
          url: `/chat/${id}/reply`,
          method: "POST",
          body,
        };
      },
      invalidatesTags: ["chats"],
    }),
    markChatRead: builder.mutation({
      query: (id) => ({
        url: `/chat/${id}/read`,
        method: "POST",
      }),
      invalidatesTags: ["chats"],
    }),
    deleteChatMessage: builder.mutation({
      query: ({ chatId, messageId, scope }) => ({
        url: `/chat/${encodeURIComponent(String(chatId))}/messages/${encodeURIComponent(String(messageId))}/delete`,
        method: "POST",
        body: { scope },
      }),
      invalidatesTags: ["chats"],
    }),
    searchUserAndChat: builder.query({
      query: ({ query, limit }) => ({
        url: "/chat/search",
        method: "GET",
        params: { q: query, limit },
      }),
      providesTags: ["chats"],
    }),
    deleteChat: builder.mutation({
      query: ({ chatId, scope }) => ({
        url: `chat/${chatId}/delete`,
        method: "POST",
        body: { scope },
      }),
    }),
  }),
});

export const {
  useCreateChatMutation,
  useDeleteChatMessageMutation,
  useGetAllChatsQuery,
  useLazyGetChatQuery,
  useMarkChatReadMutation,
  usePinChatMutation,
  useSendReplyMutation,
  useSendMessageMutation,
  useSearchUserAndChatQuery,
  useUnpinChatMutation,
  useDeleteChatMutation,
} = chatApi;
