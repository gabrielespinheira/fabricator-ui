import { type SaasNotify } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { toast } from "@/registry/bases/__base__/ui/toast"

/** Reports a change in a toast, with a way back when there is one. */
export const notifySaas: SaasNotify = (title, action) => {
  toast.add({
    title,
    actionProps: action
      ? { children: action.label, onClick: action.onClick }
      : undefined,
  })
}
