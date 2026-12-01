import { apiSlice } from "../apiSlice";

const authApi = apiSlice.injectEndpoints({
  endpoints: (builder) => ({
    login: builder.mutation({
      query: ({ body }) => ({
        url: "/auth/login",
        method: "POST",
        body: body,
      }),
      invalidatesTags: ["auth"],
    }),
    logout: builder.mutation({
      query: () => ({
        url: "/auth/logout",
        method: "POST",
      }),
      invalidatesTags: ["auth"],
    }),
    myProfile: builder.query({
      query: () => ({
        url: "/auth/profile",
        method: "GET",
      }),
      providesTags: ["auth"],
    }),
    updateProfile: builder.mutation({
      query: ({ body }) => ({
        url: "/auth/profile/update",
        method: "POST",
        body: body,
      }),
      invalidatesTags: ["auth"],
    }),
    chanagePassword: builder.mutation({
      query: ({ body }) => ({
        url: "/auth/change-password",
        method: "POST",
        body: body,
      }),
      invalidatesTags: ["auth"],
    }),
    attendanceStatus: builder.query({
      query: () => ({
        url: "/attendance/status",
        method: "GET",
      }),
      providesTags: ["auth"],
    }),
    attendanceUpdate: builder.mutation({
      query: ({ body }) => ({
        url: "/attendance",
        method: "POST",
        body: body,
      }),
      invalidatesTags: ["auth"],
    }),
  }),
});

export const {
  useLoginMutation,
  useLogoutMutation,
  useMyProfileQuery,
  useUpdateProfileMutation,
  useChanagePasswordMutation,
  useAttendanceStatusQuery,
  useAttendanceUpdateMutation,
} = authApi;
