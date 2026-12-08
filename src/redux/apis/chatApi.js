import { apiSlice } from "../apiSlice";

const chatApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    getAllChats: builder.query({
      query: () => ({
        url: "/chat",
        method: "GET",
      }),
      providesTags: ["chats"],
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

export const { useGetAllChatsQuery, useSearchUserAndChatQuery } = chatApi;
