import { apiSlice } from "../apiSlice";

const csvResponseHandler = (fallbackFilename) => async (response) => {
  const contentType = response.headers.get("content-type") || "";

  if (contentType.includes("application/json")) {
    return response.json();
  }

  const disposition = response.headers.get("content-disposition") || "";
  const filename = disposition.match(/filename="?([^";]+)"?/i)?.[1];

  return {
    blob: await response.blob(),
    filename: filename || fallbackFilename,
  };
};

const employeeApi = apiSlice.injectEndpoints({
  overrideExisting: true,
  endpoints: (builder) => ({
    getEmployees: builder.query({
      query: ({
        search = "",
        status = "",
        role = "",
        from = "",
        to = "",
        page = 1,
        perPage = "",
      }) => {
        const params = new URLSearchParams();

        if (search) params.set("search", search);
        if (status) params.set("status", status);
        if (role) params.set("role", role);
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        if (perPage) params.set("per_page", String(perPage));
        params.set("page", String(page));

        return {
          url: `/employees?${params.toString()}`,
          method: "GET",
        };
      },
      providesTags: ["employees"],
    }),
    getEmployee: builder.query({
      query: ({ id }) => ({
        url: `/employees/${id}`,
        method: "GET",
      }),
      providesTags: (result, error, { id }) => [{ type: "employees", id }],
    }),
    getEmployeeCreateForm: builder.query({
      query: () => ({
        url: "/employees/create",
        method: "GET",
      }),
      providesTags: ["employees"],
    }),
    createEmployee: builder.mutation({
      query: ({ body }) => ({
        url: "/employees/create",
        method: "POST",
        body: body,
      }),
      invalidatesTags: ["employees"],
    }),
    updateEmployee: builder.mutation({
      query: ({ id, body }) => ({
        url: `/employees/${id}/update`,
        method: "POST",
        body: body,
      }),
      invalidatesTags: ["employees"],
    }),
    updateEmployeeStatus: builder.mutation({
      query: ({ id, body }) => ({
        url: `/employees/${id}/status`,
        method: "POST",
        body,
      }),
      invalidatesTags: (result, error, { id }) => [
        "employees",
        { type: "employees", id },
      ],
    }),
    getEmployeePermissions: builder.query({
      query: ({ type = "role", role = "", employeeId = "" }) => {
        const params = new URLSearchParams();

        params.set("type", type);
        params.set("role", role || "");
        params.set("employee_id", employeeId ? String(employeeId) : "");

        return {
          url: `/employees/permissions?${params.toString()}`,
          method: "GET",
        };
      },
      providesTags: ["employees"],
    }),
    saveEmployeePermissions: builder.mutation({
      query: ({ body }) => ({
        url: "/employees/permissions",
        method: "POST",
        body,
      }),
      invalidatesTags: ["employees"],
    }),
    getEmployeeAttendance: builder.query({
      query: ({
        search = "",
        role = "",
        employeeId = "",
        status = "",
        from = "",
        to = "",
        page = 1,
      }) => {
        const params = new URLSearchParams();

        if (search) params.set("search", search);
        if (role) params.set("role", role);
        if (employeeId) params.set("employee_id", String(employeeId));
        if (status) params.set("status", status);
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        params.set("page", String(page));

        return {
          url: `/employees/attendance?${params.toString()}`,
          method: "GET",
        };
      },
      providesTags: ["employees"],
    }),
    getEmployeeAttendanceDetail: builder.query({
      query: ({ employeeId, status = "", from = "", to = "", page = 1 }) => {
        const params = new URLSearchParams();

        if (status) params.set("status", status);
        if (from) params.set("from", from);
        if (to) params.set("to", to);
        params.set("page", String(page));

        return {
          url: `/employees/attendance/${employeeId}?${params.toString()}`,
          method: "GET",
        };
      },
      providesTags: (result, error, { employeeId }) => [
        "employees",
        { type: "employees", id: employeeId },
      ],
    }),
    downloadEmployeeAttendance: builder.mutation({
      query: ({ from = "", to = "" } = {}) => {
        const params = new URLSearchParams({ export: "csv" });
        if (from) params.set("from", from);
        if (to) params.set("to", to);

        return {
          url: `/employees/attendance?${params.toString()}`,
          method: "GET",
          responseHandler: csvResponseHandler("attendance.csv"),
        };
      },
    }),
    downloadEmployeeAttendanceDetail: builder.mutation({
      query: ({ employeeId, from = "", to = "" }) => {
        const params = new URLSearchParams({ export: "csv" });
        if (from) params.set("from", from);
        if (to) params.set("to", to);

        return {
          url: `/employees/attendance/${employeeId}?${params.toString()}`,
          method: "GET",
          responseHandler: csvResponseHandler(
            `attendance-${employeeId}.csv`,
          ),
        };
      },
    }),
  }),
});

export const {
  useGetEmployeesQuery,
  useGetEmployeeQuery,
  useGetEmployeeCreateFormQuery,
  useCreateEmployeeMutation,
  useUpdateEmployeeMutation,
  useUpdateEmployeeStatusMutation,
  useGetEmployeePermissionsQuery,
  useSaveEmployeePermissionsMutation,
  useGetEmployeeAttendanceQuery,
  useGetEmployeeAttendanceDetailQuery,
  useDownloadEmployeeAttendanceMutation,
  useDownloadEmployeeAttendanceDetailMutation,
} = employeeApi;
