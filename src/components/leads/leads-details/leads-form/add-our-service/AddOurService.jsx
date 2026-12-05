import React from "react";
import styles from "@/components/dashboard/leads/Leads.module.css";

const AddOurService = ({
  leadId,
  initialData = null,
  apiDropdownData,
  formData,
  handleFormChange,
  formIndex = 0,
  formSection = "our_service_plan_detail",
  handleUpdate,
}) => {
  const isEditing = Boolean(initialData?.id);
  const providers = apiDropdownData?.data?.options?.providers || [];
  const quote_period = apiDropdownData?.data?.options?.quote_period;
  const service = formData?.[formSection]?.[formIndex] || {};
  const services = formData?.[formSection] || [];
  const selectedProviderIndex = services.findIndex(
    (item) =>
      item.provider_id !== null &&
      item.provider_id !== undefined &&
      item.provider_id !== "",
  );
  const selectedProviderId =
    selectedProviderIndex >= 0
      ? services[selectedProviderIndex].provider_id
      : null;
  const isProviderRestricted =
    selectedProviderIndex >= 0 && formIndex !== selectedProviderIndex;
  const hasServiceProvider =
    service.provider_id !== null &&
    service.provider_id !== undefined &&
    service.provider_id !== "";
  const isProviderLocked = isProviderRestricted && hasServiceProvider;
  const providerOptions = isProviderRestricted
    ? providers.filter(
        (provider) =>
          String(provider.id) === String(selectedProviderId) ||
          String(provider.id) === String(service.provider_id),
      )
    : providers;
  const plansByProvider = apiDropdownData?.data?.options?.plans || {};
  const plans = [
    ...(plansByProvider[service.provider_id] ||
      plansByProvider[String(service.provider_id)] ||
      []),
  ];
  if (
    initialData?.plan &&
    !plans.some((plan) => String(plan.id) === String(initialData.plan_id))
  ) {
    plans.push(initialData.plan);
  }
  const onChange = (event) => handleFormChange(event, formSection, formIndex);

  return (
    <div className={styles.creditModalBox}>
      <h2 className={styles.contactModalTitle}>
        {isEditing ? "Edit Service" : "Add Our Service"}
      </h2>{" "}
      <p className={styles.providerNote} role="note">
        Note: Multiple plans can be added, but all must be from the same
        provider.
      </p>
      <form
        onSubmit={handleUpdate}
        key={initialData?.id || "new-our-service"}
        id="leadServiceForm"
        className="common-form"
      >
        <input
          type="hidden"
          name="_token"
          value="Z8T4Z4wcLu3bq04L5SxjiCocVuxKCOKs0PIxupUi"
          autocomplete="off"
        />{" "}
        <input type="hidden" name="is_info" id="serviceIsInfo" value="0" />
        <div className={`${styles.formGrid} ${styles.formGrid3}`}>
          <div className="form-group">
            <label>Provider</label>
            <select
              name="provider_id"
              id="serviceProvider"
              className="provider-select"
              value={service.provider_id ?? ""}
              disabled={isProviderLocked}
              onChange={onChange}
              required
            >
              <option value="">Select Provider</option>
              {providerOptions.map((provider) => (
                <option key={provider.id} value={provider.id}>
                  {provider.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>Plan</label>
            <select
              name="plan_id"
              id="servicePlan"
              className="plan-select"
              value={service.plan_id ?? ""}
              onChange={onChange}
              required
            >
              <option value="">Select Plan</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group" id="servicePeriodWrap">
            <label>Quot Period</label>
            <select
              name="quote_period"
              id="servicePeriod"
              className="quote-period-select"
              value={service.quote_period || "Yearly"}
              onChange={onChange}
            >
              {quote_period.map((plan) => (
                <option key={plan} value={plan}>
                  {plan}
                </option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label>SKU</label>
            <input
              type="text"
              name="sku"
              id="serviceSku"
              className="sku-input"
              value={service.sku || ""}
              readOnly
            />
          </div>
          <div className="form-group">
            <label>Quantity</label>
            <input
              type="number"
              name="quantity"
              id="serviceQty"
              min="1"
              value={service.quantity ?? ""}
              onChange={onChange}
              required
            />
          </div>
          <div className="form-group">
            <label id="serviceRateLabel">Rate</label>
            <input
              type="number"
              name="rate"
              id="serviceRate"
              className="rate-input"
              min="0"
              step="0.01"
              value={service.rate ?? ""}
              onChange={onChange}
            />
          </div>
          <div
            className="form-group"
            id="serviceDomainWrap"
            style={{ display: "none" }}
          >
            <label>Domain Name</label>
            <input
              type="text"
              name="domain"
              id="serviceDomain"
              placeholder="example.com"
              value={service.domain || ""}
              onChange={onChange}
            />
          </div>
          <div
            className="form-group"
            id="serviceRenewalWrap"
            style={{ display: "none" }}
          >
            <label>Renewal Date</label>
            <div className="date-input">
              <input
                type="date"
                name="renewal_date"
                id="serviceRenewal"
                value={service.renewal_date || ""}
                onChange={onChange}
              />
            </div>
          </div>
        </div>
        <div className={styles.submitWrap}>
          <button type="submit" className={styles.submitBtn}>
            Save
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddOurService;
