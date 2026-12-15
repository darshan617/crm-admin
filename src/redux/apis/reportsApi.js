import { apiSlice } from "../apiSlice";

const fileResponseHandler = (fallbackFilename) => async (response) => {
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json") || contentType.includes("text/html")) {
    try {
      return contentType.includes("application/json")
        ? await response.json()
        : { success: false, message: "Unable to export report." };
    } catch {
      return { success: false, message: "Unable to export report." };
    }
  }

  const disposition = response.headers.get("content-disposition") || "";
  const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1];

  return {
    blob: await response.blob(),
    filename: filename || fallbackFilename,
  };
};

const reportsApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    reports: builder.query({
      query: (params) => ({
        url: "/reports",
        method: "GET",
        params,
      }),
      providesTags: ["reports"],
    }),
    reportDetail: builder.query({
      query: (report) => ({
        url: `/reports/${report}`,
        method: "GET",
      }),
      providesTags: ["reports"],
    }),
    exportReport: builder.mutation({
      query: ({ url, filename }) => ({
        url,
        method: "GET",
        responseHandler: fileResponseHandler(filename || "report.csv"),
      }),
    }),
  }),
});

export const {
  useReportsQuery,
  useReportDetailQuery,
  useExportReportMutation,
} = reportsApi;
