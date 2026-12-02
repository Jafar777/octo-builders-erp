"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { api, errorText } from "@/lib/clientApi";
import { isTopRole } from "@/lib/permissions";
import { useConfirm } from "@/components/erp/ui/Feedback";
import { ordersChanged } from "@/components/erp/orders/ordersChanged";

// The CEO's "delete for good" on any request (leave, overtime, purchase, work), whatever
// its state (CEO change request #22). Nobody else sees it.
export default function DeleteOrderButton({ kind, id, onDeleted }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const confirm = useConfirm();
  const [error, setError] = useState("");
  if (!user || !isTopRole(user.role)) return null;
  async function remove() {
    if (!(await confirm({ text: t("erp.orders.deleteConfirm"), kind: "delete" }))) return;
    try {
      await api(`/api/orders/${kind}/${id}`, { method: "DELETE" });
      ordersChanged();
      onDeleted?.();
    } catch (err) {
      setError(errorText(t, err));
    }
  }
  return (
    <>
      <button type="button" onClick={remove} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-red-300 hover:bg-red-500/10" title={t("common.delete")} aria-label={t("common.delete")}>
        <Trash2 size={14} />
      </button>
      {error && <span className="text-xs text-red-300">{error}</span>}
    </>
  );
}
