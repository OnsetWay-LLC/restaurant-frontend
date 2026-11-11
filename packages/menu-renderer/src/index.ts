/*
 * ==========================================
 * @onsetway/menu-renderer
 * ==========================================
 *
 * The restaurant's own menu look, shared by:
 *
 * - Restaurant «Menu branding» (the owner's
 *   live preview)
 * - the guests' QR menu (customer-web)
 * - the printable menu
 *
 * One renderer, so what the owner previews is
 * exactly what guests see.
 */

// branding (data, mock-only proposal)
export * from "./branding/branding.types";
export * from "./branding/branding-defaults";
export * from "./branding/branding-mapper";
export * from "./branding/templates";
export * from "./branding/design-recipes";

// menu data (Menu v2.0 §2.14) + preview sample
export * from "./menu/branch-menu.types";
export * from "./menu/localized";
export * from "./menu/sample-menu";
export * from "./menu/money";
export * from "./menu/menu-model";

// guest's cart (pure)
export * from "./cart/cart";

// theme engine
export * from "./theme/color";
export * from "./theme/contrast";
export * from "./theme/palette";
export * from "./theme/extract";
export * from "./theme/presets";
export * from "./theme/css-vars";

// fonts
export * from "./fonts/font-catalog";
export * from "./fonts/font-loader";

// menu texts (customer/menu, 9 languages)
export * from "./i18n/use-menu-text";

// shared pieces
export * from "./shared/MenuThemeRoot";
export * from "./shared/MenuArt";
export * from "./shared/ItemPicture";
export * from "./shared/media";
export * from "./shared/contact";

// the QR menu (T2)
export { DigitalMenu } from "./digital/DigitalMenu";
export type { DigitalMenuProps, HostCart, HostCartLine } from "./digital/DigitalMenu";
export type { CheckoutMode, OrderRequest, PlacedOrder } from "./digital/CartFlow";
export * from "./digital/digital-logic";
export { BottomSheet } from "./digital/BottomSheet";
export type { BottomSheetProps } from "./digital/BottomSheet";

// the printed menu (T3)
export * from "./print/paginate";
export { QrCode } from "./print/QrCode";
export { qrPath } from "./print/qr";
export { PrintMenu, PrintPreview } from "./print/PrintMenu";
export { printMenu } from "./print/print-menu";
export { downloadMenuPdf, pdfFileName } from "./print/download-pdf";
export { CartEffectPreview, EntrancePreview, IntroPreview } from "./motion/MotionPreviews";
export { BuilderDemo } from "./builder/BuilderDemo";
export { IngredientIcon } from "./builder/BuilderArt";
export * from "./builder/ingredients";
export * from "./builder/layer-art";
export * from "./shared/brand-layout";
export * from "./photos/photo-library";
export * from "./photos/menu-photos";
export type { PrintMenuProps } from "./print/PrintMenu";
