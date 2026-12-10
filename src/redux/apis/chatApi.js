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
    markChatRead: builder.mutation({
      query: (id) => ({
        url: `/chat/${id}/read`,
        method: "POST",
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
  }),
});

export const {
  useCreateChatMutation,
  useGetAllChatsQuery,
  useLazyGetChatQuery,
  useMarkChatReadMutation,
  usePinChatMutation,
  useSendMessageMutation,
  useSearchUserAndChatQuery,
  useUnpinChatMutation,
} = chatApi;
