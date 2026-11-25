import {
  useState,
} from "react";

import {
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  PrinterEditor,
  PrinterSetupWizard,
} from "@onsetway/self-service";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  usePageBranch,
} from "../../dining/dining-common";

import {
  PRINTER_PURPOSES,
  PRINTERS,
  type PrinterPurpose,
} from "./printers-logic";

/*
 * ==========================================
 * PRINTER SETUP — /settings/printers/new
 * (?purpose=…) and /settings/printers/:id
 * (?branch=…)
 * ==========================================
 *
 * The shared wizard / editor from
 * @onsetway/self-service (the kitchen screen
 * and the cashier open the same one).
 */
const LIST_PATH = "/settings/printers";

const purposeOf = (value: string | null): PrinterPurpose | null => ((PRINTER_PURPOSES as readonly string[]).includes(String(value)) ? (value as PrinterPurpose) : null);

export function PrinterSetupPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { branches } = useBranchContext();
  const [branchId] = usePageBranch();
  const canManage = useCan(PRINTERS.manage);

  return (
    <PrinterSetupWizard
      branchId={params.get("branch") || branchId}
      branches={branches.map((row) => ({ id: row.id, name: row.name }))}
      purpose={purposeOf(params.get("purpose"))}
      canManage={canManage}
      onDone={() => navigate(LIST_PATH)}
      onCancel={() => navigate(LIST_PATH)}
    />
  );
}

export function PrinterEditPage() {
  const navigate = useNavigate();
  const { id = "" } = useParams();
  const [params] = useSearchParams();
  const { branches } = useBranchContext();
  const [pageBranch] = usePageBranch();
  const canManage = useCan(PRINTERS.manage);
  const [dirty, setDirty] = useState(false);

  return (
    <>
      <LeavePageGuard when={dirty} />
      <PrinterEditor
        printerId={id}
        branchId={params.get("branch") || pageBranch}
        branches={branches.map((row) => ({ id: row.id, name: row.name }))}
        canManage={canManage}
        onDirtyChange={setDirty}
        onDone={() => navigate(LIST_PATH)}
        onCancel={() => navigate(LIST_PATH)}
      />
    </>
  );
}
