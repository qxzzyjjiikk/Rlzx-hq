import { useLanguage } from "@/runtime/i18n/language"
import icon from "./icon.jpg"

export function RlzxMark() {
  return <img src={icon} width="34" height="34" alt="" aria-hidden="true" class="rlzx-mark" />
}

export function RlzxBrand(props: { compact?: boolean }) {
  const language = useLanguage()

  return (
    <span class="rlzx-brand" data-compact={props.compact ? "" : undefined}>
      <RlzxMark />
      <span class="rlzx-brand-copy">
        <strong>{language.t("rlzx.brand.name")}</strong>
        <span>{language.t("rlzx.brand.team")}</span>
      </span>
    </span>
  )
}
