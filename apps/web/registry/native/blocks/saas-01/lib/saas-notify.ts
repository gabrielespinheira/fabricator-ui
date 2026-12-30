import { type SaasNotify } from "@/registry/bases/__base__/blocks/saas-01/lib/saas-model"
import { toast } from "@/registry/native/ui/sonner"

/** Reports a change in a toast, with a way back when there is one. */
export const notifySaas: SaasNotify = (title, action) => {
  toast(
    title,
    action && { action: { label: action.label, onPress: action.onClick } }
  )
}
