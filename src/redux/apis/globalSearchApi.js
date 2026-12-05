import { apiSlice } from "../apiSlice";

const globalSearchApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    globalSearch: builder.query({
      query: ({ query, limit = 5 }) => {
        const params = new URLSearchParams({
          query,
          limit: String(limit),
        });

        return {
          url: `/search?${params.toString()}`,
          method: "GET",
          headers: {
            Accept: "application/json",
          },
        };
      },
    }),
  }),
});

export const { useGlobalSearchQuery } = globalSearchApi;
