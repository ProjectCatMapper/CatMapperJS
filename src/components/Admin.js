import { apiBaseUrl } from '../api/endpoints';
import { getUsesEditError, updateUsesEditField, filterContextualEditProperties } from '../utils/adminUsesEdit';
import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Collapse,
  List,
  ListItemButton,
  ListItemText,
  Radio,
  Modal,
  RadioGroup,
  Typography,
  Select as MuiSelect,
  TextField,
  MenuItem,
  InputLabel,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Switch
} from "@mui/material";
import { useAuth } from './AuthContext';
import { DataGrid, GridToolbar } from '@mui/x-data-grid';
import CircularProgress from "@mui/material/CircularProgress";
import FooterLinks from "./FooterLinks";
import CardContent from '@mui/material/CardContent';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import SavedCmidInsertPopover from './SavedCmidInsertPopover';
import { Link } from "react-router-dom";

const INITIAL_FORM_STATE = {
  s1_1: "edit",
  s1_2: "",
  s1_3: "",
  s1_4: "",
  s1_5: "",
  s1_6: "",
  s1_7: "",
  s1_8: ""
};

const mergeCompactMenuProps = (menuProps = {}) => ({
  ...menuProps,
  slotProps: {
    ...menuProps.slotProps,
    paper: {
      ...menuProps.slotProps?.paper,
      sx: {
        '& .MuiMenuItem-root': { minHeight: 26, py: 0.25 },
        ...menuProps.slotProps?.paper?.sx,
      },
    },
  },
});

const compactSelectSx = (sx) => {
  const nextSx = sx && !Array.isArray(sx) && typeof sx === "object" ? { ...sx } : sx;

  if (nextSx && typeof nextSx === "object" && !Array.isArray(nextSx)) {
    if (typeof nextSx.height === "number" && nextSx.height > 30) {
      nextSx.height = 30;
    }
    if (typeof nextSx.minHeight === "number" && nextSx.minHeight > 30) {
      nextSx.minHeight = 30;
    }
    if (typeof nextSx.mb === "number" && nextSx.mb > 1) {
      nextSx.mb = 1;
    }
    if (typeof nextSx.mt === "number" && nextSx.mt > 0.5) {
      nextSx.mt = 0.5;
    }

    return {
      ...nextSx,
      "& .MuiSelect-select": {
        py: 0.2,
        minHeight: "1.25em",
        ...nextSx["& .MuiSelect-select"],
      },
    };
  }

  return [
    { "& .MuiSelect-select": { py: 0.2, minHeight: "1.25em" } },
    ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
  ];
};

const Select = ({ MenuProps, size = "small", sx, ...props }) => (
  <MuiSelect
    {...props}
    size={size}
    MenuProps={mergeCompactMenuProps(MenuProps)}
    sx={compactSelectSx(sx)}
  />
);

const ADMIN_USES_PROPERTY_ACTIONS = new Set(["add", "edit", "delete"]);

const EXCLUDED_ADMIN_USES_PROPERTIES = new Set([
  "createdat",
  "createdbyuserid",
  "contributionid",
  "geopolygon",
  "log",
  "logid",
  "modifiedbyotheruser",
  "owneruserid",
]);

export const filterUsesPropertyOptions = (options, action) => (
  ADMIN_USES_PROPERTY_ACTIONS.has(String(action || "").trim().toLowerCase())
    ? options.filter(
      (option) => !EXCLUDED_ADMIN_USES_PROPERTIES.has(
        String(option || "").trim().toLowerCase()
      )
    )
    : options
);

const ROUTINE_OPTIONS = [
  { key: "is_valid_json", label: "is_valid_json" },
  { key: "validateJSON", label: "validateJSON" },
  { key: "checkDomains", label: "checkDomains" },
  { key: "backup2CSV", label: "backup2CSV" },
  { key: "getBadCMID", label: "getBadCMID" },
  { key: "getMultipleLabels", label: "getMultipleLabels" },
  { key: "getBadComplexProperties", label: "getBadComplexProperties" },
  { key: "getBadDomains", label: "getBadDomains" },
  { key: "getBadRelations", label: "getBadRelations" },
  { key: "CMNameNotInName", label: "CMNameNotInName" },
  { key: "fixMetaTypes", label: "fixMetaTypes" },
  { key: "noUSES", label: "noUSES" },
  { key: "checkUSES", label: "checkUSES" },
  { key: "updateUSES", label: "updateUSES" },
  { key: "reportChanges", label: "reportChanges" },
  { key: "missingCMName", label: "missingCMName" },
  { key: "getBadContextual", label: "getBadContextual" },
  { key: "get_duplicate_empty_USES", label: "get_duplicate_empty_USES" },
  { key: "get_empty_nodeprops", label: "get_empty_nodeprops" },
  { key: "get_duplicate_triplets", label: "get_duplicate_triplets" },
  { key: "getInappropriateprops_Nodes_Rels", label: "getInappropriateprops_Nodes_Rels" },
  { key: "get_label_check", label: "get_label_check" },
  { key: "getNumeric_Checks", label: "getNumeric_Checks" },
  { key: "runRoutinesStream", label: "runRoutinesStream" },
];

export const formatAdminPropertyValue = (value) => {
  if (value === null || value === undefined) {
    return "";
  }

  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (item === null || item === undefined) {
          return "";
        }
        if (typeof item === "object") {
          return item.label ?? item.CMName ?? item.CMID ?? Object.entries(item)
            .map(([key, itemValue]) => `${key}: ${formatAdminPropertyValue(itemValue)}`)
            .join(", ");
        }
        return String(item);
      })
      .filter((item) => item.trim() !== "")
      .join(" || ");
  }

  if (typeof value === "object") {
    return Object.entries(value)
      .map(([key, itemValue]) => `${key}: ${formatAdminPropertyValue(itemValue)}`)
      .join(", ");
  }

  return String(value);
};

const parseStoredRelation = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string" || !value.trim()) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const selectedStoredRelation = (input) => {
  if (Array.isArray(input?.s1_4)) {
    const selectedIndex = Number(input.s1_7) - 1;
    return Array.isArray(input.s1_4[selectedIndex]) ? input.s1_4[selectedIndex] : [];
  }
  return parseStoredRelation(input?.s1_7);
};

const reviewDetail = (label, value) => ({
  label,
  value: formatAdminPropertyValue(value) || "Not provided",
});

export const getChangeReviewDetails = (review) => {
  const input = review?.input || {};
  const action = review?.action || "Proposed change";
  const operation = String(input.s1_1 || "change").trim();
  const details = [reviewDetail("Change type", action)];

  if (action === "add/edit/delete node property") {
    details.push(
      reviewDetail("Operation", operation),
      reviewDetail("Node CMID", input.s1_2 || review?.targetCmid),
      reviewDetail("Property", input.s1_7),
    );
    if (operation !== "delete") details.push(reviewDetail("Proposed value", input.s1_3));
    return details;
  }

  if (action === "add/edit/delete USES property" || action === "add/edit/delete CATEGORY MERGING property") {
    const [source = {}, relationship = {}, target = {}] = selectedStoredRelation(input);
    const property = input.s1_8;
    details.push(
      reviewDetail("Operation", operation),
      reviewDetail("Category", `${source.CMID || input.s1_2 || ""}${source.CMName ? ` — ${source.CMName}` : ""}`),
      reviewDetail(action.includes("USES") ? "Dataset" : "Related category", `${target.CMID || ""}${target.CMName ? ` — ${target.CMName}` : ""}`),
      reviewDetail("Relationship key", relationship.Key),
      reviewDetail("Property", property),
      reviewDetail("Current value", relationship[property]),
    );
    if (operation !== "delete") details.push(reviewDetail("Proposed value", input.s1_3));
    return details;
  }

  if (action === "merge nodes") {
    return [...details, reviewDetail("Keep node", input.s1_2), reviewDetail("Merge and remove node", input.s1_3),
      ...(typeof input.removeCyclicParents === "boolean"
        ? [reviewDetail("Remove cyclical parents", input.removeCyclicParents ? "Yes" : "No")] : [])];
  }

  if (action === "delete node") {
    return [...details, reviewDetail("Node CMID", input.s1_2 || review?.targetCmid), reviewDetail("Node name", input.s1_7)];
  }

  if (["delete USES relation", "delete CATEGORY MERGING relation", "delete MERGING relation", "move USES tie", "move CATEGORY MERGING tie"].includes(action)) {
    const [source = {}, relationship = {}, target = {}] = selectedStoredRelation(input);
    details.push(
      reviewDetail("Source", `${source.CMID || input.s1_2 || ""}${source.CMName ? ` — ${source.CMName}` : ""}`),
      reviewDetail(action.includes("USES") ? "Dataset" : "Related category", `${target.CMID || ""}${target.CMName ? ` — ${target.CMName}` : ""}`),
      reviewDetail("Relationship key", relationship.Key),
    );
    if (action.startsWith("move")) details.push(reviewDetail("Move to CMID", input.s1_3));
    return details;
  }

  return [
    ...details,
    reviewDetail("Target CMID", review?.targetCmid || input.s1_2),
    reviewDetail("Requested value", input.s1_3),
  ];
};

export const formatChangeReviewProposal = (review) => {
  const input = review?.input || {};
  const operation = String(input.s1_1 || "change").trim();
  const newValue = formatAdminPropertyValue(input.s1_3);
  if (review?.action === "add/edit/delete node property") {
    const property = String(input.s1_7 || "property");
    return `${operation} node ${property}${operation === "delete" ? "" : `: ${newValue}`}`;
  }
  if (review?.action === "add/edit/delete USES property") {
    const selectedIndex = Number(input.s1_7) - 1;
    const relation = Array.isArray(input.s1_4) ? input.s1_4[selectedIndex] : null;
    const relationshipProps = Array.isArray(relation) ? relation[1] || {} : {};
    const dataset = Array.isArray(relation) ? relation[2] || {} : {};
    const property = String(input.s1_8 || "property");
    const oldValue = formatAdminPropertyValue(relationshipProps[property]);
    const change = operation === "delete"
      ? `${property}: ${oldValue}`
      : `${property}: ${oldValue || "(empty)"} → ${newValue}`;
    return `${operation} USES ${change}${dataset.CMID ? ` on ${dataset.CMID}` : ""}`;
  }
  if (review?.action === "merge nodes") {
    return `merge ${input.s1_3 || "discard node"} into ${input.s1_2 || "keep node"}`;
  }
  if (review?.action === "delete node") {
    return `delete node ${input.s1_2 || review?.targetCmid || ""}`.trim();
  }
  if (review?.action === "delete USES relation") {
    return `delete selected USES relation for ${input.s1_2 || review?.targetCmid || ""}`.trim();
  }
  if (review?.action === "move USES tie") {
    return `move selected USES tie from ${input.s1_2 || ""} to ${input.s1_3 || ""}`.trim();
  }
  return review?.action || "Proposed change";
};

const formatRoutineCellValue = (value) => {
  if (value === null || value === undefined) {
    return "";
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  return String(value);
};

const isRoutineTableRow = (value) => (
  value && typeof value === "object" && !Array.isArray(value)
);

const getRowsFromRoutineArray = (items) => items.map((item, index) => {
  const row = isRoutineTableRow(item) ? item : { value: item };
  return { ...row, id: row.id ?? index };
});

const getRoutineSummaryRows = (data, tableKey) => {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return [];
  }

  return Object.entries(data)
    .filter(([key]) => key !== tableKey)
    .filter(([, value]) => !Array.isArray(value) && !isRoutineTableRow(value))
    .map(([key, value]) => ({ key, value: formatRoutineCellValue(value) }));
};

const getNestedRoutineTable = (data) => {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return null;
  }

  const nestedTableEntry = Object.entries(data).find(([, value]) => (
    Array.isArray(value) && value.length > 0
  ));

  if (!nestedTableEntry) {
    return null;
  }

  const [tableKey, tableItems] = nestedTableEntry;
  return {
    title: tableKey,
    rows: getRowsFromRoutineArray(tableItems),
    summaryRows: getRoutineSummaryRows(data, tableKey),
  };
};

const getRoutineDataRows = (data) => {
  if (Array.isArray(data)) {
    return getRowsFromRoutineArray(data);
  }

  if (data && typeof data === "object") {
    return Object.entries(data).map(([key, value], index) => {
      if (isRoutineTableRow(value)) {
        return { id: index, key, ...value };
      }
      return { id: index, key, value };
    });
  }

  return data === null || data === undefined ? [] : [{ id: 0, value: data }];
};

const getRoutineDataColumns = (rows) => {
  const fields = Array.from(
    rows.reduce((fieldSet, row) => {
      Object.keys(row).forEach((field) => {
        if (field !== "id") {
          fieldSet.add(field);
        }
      });
      return fieldSet;
    }, new Set())
  );

  return fields.map((field) => ({
    field,
    headerName: field,
    minWidth: 160,
    flex: 1,
    valueFormatter: (value) => formatRoutineCellValue(value),
  }));
};

const formatDuplicateTripletMergeFailure = (failure) => {
  const details = failure?.details;
  const rowLabel = `CMID ${failure?.CMID || "unknown"}, Key ${failure?.Key || "unknown"}, datasetID ${failure?.datasetID || "unknown"}`;
  if (details?.conflicts?.length > 0) {
    const conflictText = details.conflicts.map((conflict) => {
      const values = (conflict.values || [])
        .map((item) => `${item.relID || "unknown rel"}: ${JSON.stringify(item.value)}`)
        .join("; ");
      return `${conflict.property}: ${values}`;
    }).join("; ");
    return `${rowLabel} -> ${conflictText}`;
  }
  return `${rowLabel} -> ${failure?.error || "Unable to merge"}`;
};

const Admin = ({ database }) => {
  const { authLevel, cred, user } = useAuth();
  const isGlobalAdmin = Number(authLevel) > 1;
  const [firstDropdownValue, setFirstDropdownValue] = useState(
    "add/edit/delete USES property"
  );
  const [users, setUsers] = useState([]);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [userLookupQuery, setUserLookupQuery] = useState("");
  const [userLookupResults, setUserLookupResults] = useState([]);
  const [selectedLookupUserId, setSelectedLookupUserId] = useState("");
  const [userLookupFilterModel, setUserLookupFilterModel] = useState({ items: [] });
  const [userLookupColumnVisibilityModel, setUserLookupColumnVisibilityModel] = useState({
    updatedRelationships: false,
    deletedObjects: false,
  });
  const [userStatusSummary, setUserStatusSummary] = useState({});
  const [userEditForm, setUserEditForm] = useState({
    userid: "",
    first: "",
    last: "",
    username: "",
    email: "",
    database: "",
    intendedUse: "",
    access: "",
    role: "",
  });
  const [CMIDText, setCMIDText] = useState('');
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [tableData, setTableData] = useState([]);
  const [ntableData, setnTableData] = useState([]);
  const [tableDropdownValues, setTableDropdownValues] = useState({});
  const [datasetID, setDatasetID] = useState('')
  const [mergeConfirmOpen, setMergeConfirmOpen] = useState(false);
  const [mergePreview, setMergePreview] = useState({ keep: null, discard: null });
  const [cyclicParentChoice, setCyclicParentChoice] = useState("");
  const [submittedReviewOpen, setSubmittedReviewOpen] = useState(false);
  const [submittedReview, setSubmittedReview] = useState(null);
  const [pendingChangeReviews, setPendingChangeReviews] = useState([]);
  const [changeReviewDecisionInFlight, setChangeReviewDecisionInFlight] = useState("");
  const [changeReviewNotice, setChangeReviewNotice] = useState("");
  const [rejectReview, setRejectReview] = useState(null);
  const [rejectComment, setRejectComment] = useState("");
  const [changeReviewEmailEnabled, setChangeReviewEmailEnabled] = useState(true);
  const [changeReviewEmailDeliveryEnabled, setChangeReviewEmailDeliveryEnabled] = useState(false);
  const [passwordConfirmOpen, setPasswordConfirmOpen] = useState(false);
  const [passwordConfirmTarget, setPasswordConfirmTarget] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [collapsedSections, setCollapsedSections] = useState({
    "Edit Options": false,
    "User Options": false,
    "Database Checks": false,
  });
  const [routineParams, setRoutineParams] = useState({
    return_type: "data",
    save: "true",
    cmid: "",
    dateStart: "",
    dateEnd: "",
    action: "default",
    user: "",
    property: "parentContext",
    value: "",
  });
  const [routineOutput, setRoutineOutput] = useState("");
  const [routineDataTitle, setRoutineDataTitle] = useState("");
  const [routineSummaryRows, setRoutineSummaryRows] = useState([]);
  const [routineDataRows, setRoutineDataRows] = useState([]);
  const [routineDataColumns, setRoutineDataColumns] = useState([]);
  const [selectedDuplicateTripletIds, setSelectedDuplicateTripletIds] = useState([]);
  const [duplicateTripletMergeConfirmOpen, setDuplicateTripletMergeConfirmOpen] = useState(false);

  const openAmbiguousTiesModal = () => setOpen(true);
  const closeAmbiguousTiesModal = () => setOpen(false);

  const ownerScopedEditKeys = [
    "add/edit/delete USES property",
    "add/edit/delete node property",
    "merge nodes",
    "move USES tie",
    "delete node",
    "delete USES relation",
  ];

  const allSections = [
    {
      label: "Edit Options",
      keys: [
        "add/edit/delete USES property",
        "add/edit/delete CATEGORY MERGING property",
        "add/edit/delete node property",
        "merge nodes",
        "move USES tie",
        "move CATEGORY MERGING tie",
        "add credible comment",
        "delete node",
        "delete USES relation",
        "delete CATEGORY MERGING relation",
        "delete MERGING relation",
        "create new domain",
        //"add foci",
      ],
    },
    {
      label: "User Options",
      keys: ["review proposed changes", "lookup/edit users", "create new user", "change user password", "approve new users"],
    },
    {
      label: "Database Checks",
      keys: ROUTINE_OPTIONS.map((option) => option.key),
    },
  ];
  const sections = isGlobalAdmin
    ? allSections
    : [{ label: "Edit Options", keys: ownerScopedEditKeys }];
  const visibleAdminKeys = sections.flatMap((section) => section.keys);
  const routineOptionByKey = Object.fromEntries(
    ROUTINE_OPTIONS.map((option) => [option.key, option])
  );
  const routineKeys = ROUTINE_OPTIONS.map((option) => option.key);
  const isDatabaseRoutineSelected = routineKeys.includes(firstDropdownValue);
  const isDuplicateTripletsRoutine = firstDropdownValue === "get_duplicate_triplets";
  const selectedDuplicateTripletRows = routineDataRows.filter((row) => (
    selectedDuplicateTripletIds.includes(row.id)
  ));
  const pendingReviewCount = pendingChangeReviews.filter((review) => review.status !== "processing").length;
  const processingReviewCount = pendingChangeReviews.filter((review) => review.status === "processing").length;
  const visiblePropertyOptions = (options) => options;
  const visibleUsesPropertyOptions = (options) => options;

  const loadChangeReviews = async ({ showLoading = false } = {}) => {
    if (!isGlobalAdmin) return;
    try {
      if (showLoading) setLoading(true);
      const response = await fetch(
        `${apiBaseUrl()}/admin/change-reviews?database=${encodeURIComponent(database)}&status=open`,
        { headers: { ...(cred ? { Authorization: `Bearer ${cred}` } : {}) } }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load proposed changes.");
      setPendingChangeReviews(Array.isArray(result.reviews) ? result.reviews : []);
    } catch (error) {
      if (showLoading) alert(error.message || "Unable to load proposed changes.");
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  const loadChangeReviewPreference = async () => {
    if (!isGlobalAdmin) return;
    try {
      const response = await fetch(`${apiBaseUrl()}/admin/change-review-preferences`, {
        headers: { ...(cred ? { Authorization: `Bearer ${cred}` } : {}) },
      });
      const result = await response.json();
      if (response.ok) {
        setChangeReviewEmailEnabled(result[String(database || "").toLowerCase()] !== false);
        setChangeReviewEmailDeliveryEnabled(result.deliveryEnabled === true);
      }
    } catch (error) {
      console.error("Unable to load change-review email preference:", error);
    }
  };

  const updateChangeReviewPreference = async (enabled) => {
    try {
      setChangeReviewEmailEnabled(enabled);
      const response = await fetch(`${apiBaseUrl()}/admin/change-review-preferences`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({ database, enabled }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save email preference.");
    } catch (error) {
      setChangeReviewEmailEnabled(!enabled);
      alert(error.message || "Unable to save email preference.");
    }
  };

  const decideChangeReview = async (requestId, decision, note = "") => {
    if (
      decision === "approve"
      && !window.confirm("Are you sure you want to approve and apply this proposed change?")
    ) return;
    try {
      setChangeReviewDecisionInFlight(requestId);
      const response = await fetch(`${apiBaseUrl()}/admin/change-reviews/${encodeURIComponent(requestId)}/decision`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({ decision, note }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to decide proposed change.");
      if (result.queued === true || response.status === 202) {
        setChangeReviewNotice(result.message || "Approval started. The change is being finalized.");
      } else {
        alert(result.message);
      }
      setRejectReview(null);
      setRejectComment("");
      await loadChangeReviews();
    } catch (error) {
      alert(error.message || "Unable to decide proposed change.");
    } finally {
      setChangeReviewDecisionInFlight("");
    }
  };

  const saveRequesterApprovalNotification = async (notifyRequester) => {
    const requestId = submittedReview?.requestId;
    if (!requestId) {
      setSubmittedReviewOpen(false);
      return;
    }
    try {
      setLoading(true);
      const response = await fetch(
        `${apiBaseUrl()}/admin/change-reviews/${encodeURIComponent(requestId)}/notification`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
          },
          body: JSON.stringify({ notifyRequester }),
        }
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to save your email preference.");
      setSubmittedReviewOpen(false);
      setSubmittedReview(null);
    } catch (error) {
      alert(error.message || "Unable to save your email preference.");
    } finally {
      setLoading(false);
    }
  };

  const toggleSectionCollapse = (sectionLabel) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [sectionLabel]: !prev[sectionLabel],
    }));
  };

  const submitAdminAction = async (mergeInput = null) => {
    if (firstDropdownValue === "merge nodes" && !mergeInput?.cyclicParentToken) {
      alert("Preview the merge before confirming.");
      return;
    }
    if (firstDropdownValue === "add/edit/delete USES property") {
      const error = getUsesEditError(formData);
      if (error) {
        alert(error);
        return;
      }
    }
    try {
      if (firstDropdownValue === "move USES tie") {
        closeAmbiguousTiesModal();
      }
      setLoading(true);
      if (firstDropdownValue === "delete node") {
        const nodeCmid = (formData.s1_2 || "").trim();
        const nodeName = (formData.s1_7 || "").trim();
        const nodeLabel = nodeName
          ? `${nodeCmid} (${nodeName})`
          : nodeCmid;
        const confirmed = window.confirm(
          `Are you sure you want to delete node ${nodeLabel}? This action cannot be undone.`
        );
        if (!confirmed) {
          return;
        }
      }

      if (firstDropdownValue === "delete USES relation") {
        const confirmed = window.confirm(
          `Are you sure you want to ${firstDropdownValue} of ${JSON.parse(formData.s1_7)[0].CMName} <- ${JSON.parse(formData.s1_7)[1].Key} - ${JSON.parse(formData.s1_7)[2].CMName}? This action cannot be undone.`
        );
        if (!confirmed) {
          return;
        }
      }

      if (firstDropdownValue === "delete CATEGORY MERGING relation") {
        const confirmed = window.confirm(
          `Are you sure you want to ${firstDropdownValue} of ${JSON.parse(formData.s1_7)[0].CMName} -> ${JSON.parse(formData.s1_7)[2].CMName} (Key: ${JSON.parse(formData.s1_7)[1].Key || "NA"})? This action cannot be undone.`
        );
        if (!confirmed) {
          return;
        }
      }

      if (firstDropdownValue === "delete MERGING relation") {
        const tie = JSON.parse(formData.s1_7);
        if (!window.confirm(`Are you sure you want to delete the MERGING tie ${tie[0].CMName} -> ${tie[2].CMName}? This action cannot be undone.`)) return;
      }

      const cleanedData = {
        ...formData,
        s1_2: formData.s1_2.trim(),
        s1_3: formData.s1_3.trim(),
        ...(firstDropdownValue === "merge nodes" ? mergeInput : {}),
      };

      const response = await fetch(`${apiBaseUrl()}/admin/edit`, {
        //const response = await fetch("http://127.0.0.1:5001/admin/edit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({
          database: database,
          fun: firstDropdownValue,
          input: cleanedData,
          tabledata: ntableData,
          datasetID: datasetID
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      const result = contentType.includes("application/json")
        ? await response.json()
        : await response.text();
      if (response.ok && result?.submittedForReview) {
        setSubmittedReview(result.review || null);
        setSubmittedReviewOpen(true);
        return;
      }
      if (!response.ok) {
        alert(typeof result === "string" ? result : result.error || "Action failed");
      } else {
        alert("Action completed");
      }

    } catch (error) {
      console.error("Error submitting form:", error);
    }
    finally {
      setLoading(false);
    };
  };

  const submitAmbiguousTieResolutions = async () => {
    try {
      closeAmbiguousTiesModal();
      setLoading(true);

      const combinedData = tableData.map((row, idx) => {
        const optionA = tableDropdownValues[idx];

        return {
          ...row,       // original table data columns
          optionA,      // first dropdown
        };
      });

      const cleanedData = {
        ...formData,
        s1_2: formData.s1_2.trim(),
        s1_3: formData.s1_3.trim(),
      };

      const response = await fetch(`${apiBaseUrl()}/admin/edit`, {
        //const response = await fetch("http://127.0.0.1:5001/admin/edit", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({
          database: database,
          fun: firstDropdownValue,
          input: cleanedData,
          tabledata: combinedData,
          datasetID: datasetID
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      const result = contentType.includes("application/json")
        ? await response.json()
        : await response.text();
      if (!response.ok) {
        alert(typeof result === "string" ? result : result.error || "Action failed");
      } else if (result?.submittedForReview) {
        setSubmittedReview(result.review || null);
        setSubmittedReviewOpen(true);
      } else {
        alert("Action completed");
      }

    } catch (error) {
      console.error("Error submitting form:", error);
    }
    finally {
      setLoading(false);
    };
  };

  const checkForAmbiguousUsesTies = async () => {
    try {
      setLoading(true);
      setTableData([])

      const cleanedData = {
        ...formData,
        s1_2: formData.s1_2.trim(),
        s1_3: formData.s1_3.trim(),
      };

      const response = await fetch(`${apiBaseUrl()}/check_ambiguous_usesties`, {
        //const response = await fetch("http://127.0.0.1:5001/check_ambiguous_usesties", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({
          database: database,
          input: cleanedData
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        alert(result.error);
      } else {
        setDatasetID(result.dataset)
        if (result.status === "False") {
          const updatedTableData = (result.child_USES_check || []).map(row => ({
            ...row,
            "optionA": "To"
          }));

          setnTableData(updatedTableData);
          openAmbiguousTiesModal()
        }
        else {
          console.log("Ambiguity detected:", result)
          setTableData(result.child_USES_check)
          const initialDropdowns = {};
          (result.child_USES_check || []).forEach((row, idx) => {
            initialDropdowns[idx] = "From"; // default value
          });
          setTableDropdownValues(initialDropdowns);
          openAmbiguousTiesModal();
        }
      }

    } catch (error) {
      console.error("Error submitting form:", error);
    }
    finally {
      setLoading(false);
    };
  };

  const loadPendingUsersForApproval = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${apiBaseUrl()}/updateNewUsers`, {
        //const response = await fetch("http://127.0.0.1:5001/updateNewUsers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({
          userid: "none",
          database: database,
          process: "None",
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      const result = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

      if (!response.ok) {
        const message = typeof result === "string"
          ? result
          : (result && result.error) || "Unable to load pending users.";
        throw new Error(message);
      }

      const pendingUsers = Array.isArray(result) ? result : [];
      setUsers(pendingUsers);
      setSelectedUserIds([]);
      if (pendingUsers.length === 0) {
        alert("No pending users found.");
      }
    } catch (error) {
      const message = error?.message || "Unable to load pending users.";
      alert(message);
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const approveSelectedUsers = async () => {
    try {
      if (selectedUserIds.length === 0) {
        alert("Select at least one user to approve.");
        return;
      }

      setLoading(true);
      const response = await fetch(`${apiBaseUrl()}/updateNewUsers`, {
        //const response = await fetch("http://127.0.0.1:5001/updateNewUsers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({
          userid: selectedUserIds,
          database: database,
          process: "approve",
        }),
      });

      const contentType = response.headers.get("content-type") || "";
      const result = contentType.includes("application/json")
        ? await response.json()
        : await response.text();

      if (!response.ok) {
        const message = typeof result === "string"
          ? result
          : (result && result.error) || "Unable to approve selected users.";
        throw new Error(message);
      }

      if (result) {
        const selectedIds = new Set(selectedUserIds.map((id) => String(id)));
        setUsers((prevUsers) => prevUsers.filter((row) => !selectedIds.has(String(row.userid))));
        setSelectedUserIds([]);
        setCMIDText("Selected users approved.");
        setPopen(true);
      }
    } catch (error) {
      const message = error?.message || "Unable to approve selected users.";
      alert(message);
      console.error("Error:", error);
    } finally {
      setLoading(false);
    }
  };

  const userLookupColumns = [
    { field: "userid", headerName: "User ID", minWidth: 92, flex: 0.65 },
    { field: "username", headerName: "Username", minWidth: 130, flex: 0.95 },
    { field: "email", headerName: "Email", minWidth: 190, flex: 1.35 },
    { field: "name", headerName: "Name", minWidth: 160, flex: 1.05 },
    { field: "database", headerName: "Database", minWidth: 140, flex: 0.95 },
    { field: "access", headerName: "Access", minWidth: 95, flex: 0.65 },
    { field: "role", headerName: "Role", minWidth: 85, flex: 0.55 },
    { field: "totalActions", headerName: "Total Updates", minWidth: 120, flex: 0.8, type: "number" },
    { field: "createdNodes", headerName: "Created Nodes", minWidth: 118, flex: 0.78, type: "number" },
    { field: "updatedNodes", headerName: "Updated Nodes", minWidth: 118, flex: 0.78, type: "number" },
    { field: "updatedRelationships", headerName: "Updated Rels", minWidth: 118, flex: 0.78, type: "number" },
    { field: "deletedObjects", headerName: "Deleted", minWidth: 92, flex: 0.6, type: "number" },
  ];

  const hydrateUserEditForm = (row) => {
    if (!row) return;
    setSelectedLookupUserId(String(row.userid || ""));
    setUserEditForm({
      userid: String(row.userid || ""),
      first: row.first || "",
      last: row.last || "",
      username: row.username || "",
      email: row.email || "",
      database: row.database || "",
      intendedUse: row.intendedUse || "",
      access: row.access || "",
      role: row.role || "",
    });
  };

  const lookupUsers = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${apiBaseUrl()}/admin/users/lookup`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({
          query: userLookupQuery,
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result?.error || "Unable to lookup users.");
      }

      const rows = (result?.users || []).map((row) => {
        const stats = row?.updateStats?.total || {};
        return {
          ...row,
          name: `${row.first || ""} ${row.last || ""}`.trim(),
          totalActions: stats.totalActions || 0,
          createdNodes: stats.createdNodes || 0,
          updatedNodes: stats.updatedNodes || 0,
          updatedRelationships: stats.updatedRelationships || 0,
          deletedObjects: stats.deletedObjects || 0,
        };
      });
      setUserLookupResults(rows);
      if (rows.length === 0) {
        setSelectedLookupUserId("");
        setUserEditForm({
          userid: "",
          first: "",
          last: "",
          username: "",
          email: "",
          database: "",
          intendedUse: "",
          access: "",
          role: "",
        });
      }
    } catch (error) {
      alert(error?.message || "Unable to lookup users.");
    } finally {
      setLoading(false);
    }
  };

  const loadUserStatusSummary = async () => {
    try {
      const response = await fetch(`${apiBaseUrl()}/admin/users/status-summary`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result?.error || "Unable to load user summary.");
      }

      setUserStatusSummary(result?.summary || {});
    } catch (error) {
      console.error("Error loading user status summary:", error);
    }
  };

  const updateUserEditField = (event) => {
    const { name, value } = event.target;
    setUserEditForm((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const saveUserEdit = async () => {
    try {
      if (!userEditForm.userid) {
        alert("Select a user first.");
        return;
      }
      if (!userEditForm.username.trim() || !userEditForm.email.trim()) {
        alert("Username and email are required.");
        return;
      }
      setLoading(true);
      const response = await fetch(`${apiBaseUrl()}/admin/users/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({
          userid: userEditForm.userid,
          updates: {
            first: userEditForm.first,
            last: userEditForm.last,
            username: userEditForm.username,
            email: userEditForm.email,
            database: userEditForm.database,
            intendedUse: userEditForm.intendedUse,
            access: userEditForm.access,
            role: userEditForm.role,
          },
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result?.error || "Unable to update user.");
      }

      const updated = result?.user;
      if (updated) {
        setUserLookupResults((prev) =>
          prev.map((row) => {
            if (String(row.userid) !== String(updated.userid)) return row;
            const stats = updated?.updateStats?.total || row.updateStats?.total || {};
            return {
              ...row,
              ...updated,
              name: `${updated.first || ""} ${updated.last || ""}`.trim(),
              totalActions: stats.totalActions || 0,
              createdNodes: stats.createdNodes || 0,
              updatedNodes: stats.updatedNodes || 0,
              updatedRelationships: stats.updatedRelationships || 0,
              deletedObjects: stats.deletedObjects || 0,
            };
          })
        );
        hydrateUserEditForm(updated);
      }

      alert(result?.message || "User updated.");
    } catch (error) {
      alert(error?.message || "Unable to update user.");
    } finally {
      setLoading(false);
    }
  };

  const createAdminUser = async () => {
    const payload = {
      username: formData.s1_2.trim(),
      first: formData.s1_3.trim(),
      last: formData.s1_4.trim(),
      email: formData.s1_5.trim(),
      password: formData.s1_6,
      role: formData.s1_7,
      database,
    };
    const missing = Object.entries(payload)
      .filter(([, value]) => !value)
      .map(([field]) => field);
    if (missing.length > 0) {
      alert(`Complete all required fields: ${missing.join(", ")}.`);
      return;
    }
    if (payload.password.length < 6) {
      alert("Password must be at least 6 characters.");
      return;
    }

    try {
      setLoading(true);
      const response = await fetch(`${apiBaseUrl()}/admin/users/create`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result?.error || "Unable to create user.");
      }
      setFormData(INITIAL_FORM_STATE);
      loadUserStatusSummary();
      alert(result?.message || "User created.");
    } catch (error) {
      alert(error?.message || "Unable to create user.");
    } finally {
      setLoading(false);
    }
  };

  const closePasswordConfirmDialog = () => {
    setPasswordConfirmOpen(false);
    setPasswordConfirmTarget(null);
  };

  const resolvePasswordTargetUser = async (identifier) => {
    const lookupValue = String(identifier || "").trim();
    if (!lookupValue) {
      throw new Error("Enter a username, email, or user ID.");
    }

    const normalizedLookup = lookupValue.toLowerCase();
    const matchesLookup = (row) =>
      String(row?.userid || "") === lookupValue ||
      String(row?.username || "").toLowerCase() === normalizedLookup ||
      String(row?.email || "").toLowerCase() === normalizedLookup;

    const localMatch = userLookupResults.find(matchesLookup);
    if (localMatch) {
      return localMatch;
    }

    const response = await fetch(`${apiBaseUrl()}/admin/users/lookup`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
      },
      body: JSON.stringify({
        query: lookupValue,
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result?.error || "Unable to lookup users.");
    }

    const exactMatch = (result?.users || []).find(matchesLookup);
    if (!exactMatch) {
      throw new Error(`No user found for "${lookupValue}".`);
    }
    return exactMatch;
  };

  const requestPasswordChangeConfirmation = async () => {
    const lookupValue = (formData.s1_2 || "").trim();
    const nextPassword = String(formData.s1_3 || "");

    if (!lookupValue) {
      alert("Enter a username, email, or user ID.");
      return;
    }
    if (nextPassword.length < 6) {
      alert("New password must be at least 6 characters.");
      return;
    }

    try {
      setLoading(true);
      const matchedUser = await resolvePasswordTargetUser(lookupValue);
      setPasswordConfirmTarget(matchedUser);
      setPasswordConfirmOpen(true);
    } catch (error) {
      alert(error?.message || "Unable to prepare password change.");
    } finally {
      setLoading(false);
    }
  };

  const submitAdminPasswordChange = async () => {
    try {
      if (!passwordConfirmTarget?.userid) {
        alert("Select a valid user first.");
        return;
      }

      setLoading(true);
      const response = await fetch(`${apiBaseUrl()}/admin/users/update`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({
          userid: passwordConfirmTarget.userid,
          updates: {
            password: formData.s1_3,
          },
        }),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result?.error || "Unable to update password.");
      }

      closePasswordConfirmDialog();
      setFormData((prev) => ({
        ...prev,
        s1_2: "",
        s1_3: "",
      }));
      alert(result?.message || "Password updated.");
    } catch (error) {
      alert(error?.message || "Unable to update password.");
    } finally {
      setLoading(false);
    }
  };

  const [popen, setPopen] = useState(false);

  const closeApprovalDialog = () => {
    setPopen(false);
  };

  const [formData, setFormData] = useState(INITIAL_FORM_STATE);

  const resetAdminForm = () => {
    setMergeConfirmOpen(false);
    setMergePreview({ keep: null, discard: null });
    setFormData(INITIAL_FORM_STATE);
    setRoutineOutput("");
  };

  const selectAdminOption = (optionKey) => {
    setFirstDropdownValue(optionKey);
    resetAdminForm();
  };

  const insertSavedIntoForm = (selectedSavedCmid, targetField = "s1_2") => {
    if (!selectedSavedCmid) return;
    setFormData((prev) => {
      const current = (prev[targetField] || '').trim();
      const value = current ? `${current},${selectedSavedCmid}` : selectedSavedCmid;
      return { ...prev, [targetField]: value };
    });
  };

  const renderCmidInput = ({
    label,
    name = "s1_2",
    textFieldSx = {},
    size = "small",
    margin = "normal",
  }) => (
    <>
      <InputLabel id={`label-${name}`} style={{ color: "black " }}>
        {label}
      </InputLabel>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1.5 }}>
        <TextField
          id={`input-${name}`}
          slotProps={{ htmlInput: { 'aria-labelledby': `label-${name}` } }}
          name={name}
          value={formData[name]}
          onChange={updateFormFieldValue}
          sx={{ width: 300, mt: 0, mb: 0, ...textFieldSx }}
          variant="outlined"
          margin={margin}
          size={size}
        />
        <SavedCmidInsertPopover
          user={user}
          cred={cred}
          database={database}
          title="Insert"
          onInsert={(selectedSavedCmid) => insertSavedIntoForm(selectedSavedCmid, name)}
        />
      </Box>
    </>
  );

  const columns = [
    { field: 'userid', headerName: 'User ID', width: 150 },
    { field: 'first', headerName: 'First Name', width: 150 },
    { field: 'last', headerName: 'Last Name', width: 150 },
    { field: 'email', headerName: 'Email', width: 200 },
    { field: 'intendedUse', headerName: 'Intended Use', width: 200 },
  ];

  const updateSelectedUserIds = (newSelectionModel) => {
    setSelectedUserIds(newSelectionModel);
  };

  const updateActionType = (event) => {
    setFormData(prevFormData => ({
      ...prevFormData,
      s1_1: event.target.value
    }));
  };

  const updateTiePropertyActionType = (event) => {
    setFormData(prevFormData => ({
      ...prevFormData,
      s1_1: event.target.value,
      s1_7: "",
      s1_8: "",
      s1_3: ""
    }));
  };

  const updateAmbiguousTieParentChoice = (idx, value) => {
    setTableDropdownValues((prev) => ({ ...prev, [idx]: value }));
  };

  // trims strings immediately for textboxes and leaves objects coming from Select intact, do not change this !!!
  const updateFormFieldValue = (e) => {
    const { name, value } = e.target;
    setFormData(prevFormData => {
      if (firstDropdownValue === "add/edit/delete USES property") {
        return updateUsesEditField(prevFormData, name, value);
      }
      return { ...prevFormData, [name]: value };
    });
  };

  const updateRoutineParam = (event) => {
    const { name, value } = event.target;
    setRoutineParams((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const runDatabaseRoutine = async () => {
    try {
      if (firstDropdownValue === "is_valid_json" && !routineParams.value.trim()) {
        alert("Enter a JSON value to validate.");
        return;
      }
      if (firstDropdownValue === "updateUSES") {
        const cmidValue = routineParams.cmid.trim().toUpperCase();
        if (cmidValue && !/^(AM|SM|AD|SD)\d+$/.test(cmidValue)) {
          alert("CMID must start with AM, SM, AD, or SD and be followed by digits.");
          return;
        }
      }

      setLoading(true);
      setRoutineOutput("");
      setRoutineDataTitle("");
      setRoutineSummaryRows([]);
      setRoutineDataRows([]);
      setRoutineDataColumns([]);
      setSelectedDuplicateTripletIds([]);

      const params = new URLSearchParams();
      if (routineParams.return_type) {
        params.set("return_type", routineParams.return_type);
      }
      if (firstDropdownValue === "reportChanges") {
        if (routineParams.dateStart.trim()) {
          params.set("dateStart", routineParams.dateStart.trim());
        }
        if (routineParams.dateEnd.trim()) {
          params.set("dateEnd", routineParams.dateEnd.trim());
        }
        if (routineParams.action.trim()) {
          params.set("action", routineParams.action.trim());
        }
        if (routineParams.user.trim()) {
          params.set("user", routineParams.user.trim());
        }
      }
      if (firstDropdownValue === "noUSES" || firstDropdownValue === "checkUSES") {
        params.set("save", routineParams.save);
      }
      if (firstDropdownValue === "validateJSON") {
        params.set("property", routineParams.property);
      }
      if (firstDropdownValue === "is_valid_json") {
        params.set("value", routineParams.value.trim());
      }
      if (firstDropdownValue === "updateUSES") {
        const cmidValue = routineParams.cmid.trim().toUpperCase();
        if (cmidValue) {
          params.set("CMID", cmidValue);
        }
      }

      const queryString = params.toString();
      const response = await fetch(
        `${apiBaseUrl()}/routines/${encodeURIComponent(firstDropdownValue)}/${encodeURIComponent(database)}${queryString ? `?${queryString}` : ""}`,
        {
          method: "GET",
          headers: {
            ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
          },
        }
      );

      const contentType = response.headers.get("content-type") || "";
      const isJsonResponse = contentType.includes("application/json");
      const responseBody = isJsonResponse ? await response.json() : await response.text();
      const result = isJsonResponse
        ? JSON.stringify(responseBody, null, 2)
        : responseBody;

      if (!response.ok) {
        throw new Error(result || `Routine failed (${response.status})`);
      }

      if (routineParams.return_type === "data" && isJsonResponse) {
        const nestedTable = getNestedRoutineTable(responseBody);
        const rows = nestedTable ? nestedTable.rows : getRoutineDataRows(responseBody);
        const columns = getRoutineDataColumns(rows);

        if (rows.length > 0 && columns.length > 0) {
          setRoutineDataTitle(nestedTable?.title || "");
          setRoutineSummaryRows(nestedTable?.summaryRows || []);
          setRoutineDataRows(rows);
          setRoutineDataColumns(columns);
          setRoutineOutput("");
        } else {
          setRoutineOutput("Routine completed with no rows.");
        }
      } else {
        setRoutineOutput(result || "Routine completed with no output.");
      }
    } catch (error) {
      const message = error?.message || "Unable to run routine.";
      setRoutineDataTitle("");
      setRoutineSummaryRows([]);
      setRoutineDataRows([]);
      setRoutineDataColumns([]);
      setSelectedDuplicateTripletIds([]);
      setRoutineOutput(message);
      alert(message);
    } finally {
      setLoading(false);
    }
  };

  const mergeSelectedDuplicateTriplets = async () => {
    try {
      if (selectedDuplicateTripletRows.length === 0) {
        alert("Select at least one duplicate triplet row to merge.");
        return;
      }

      setLoading(true);
      const response = await fetch(
        `${apiBaseUrl()}/mergeUSESties`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
          },
          body: JSON.stringify({
            database,
            cred,
            rows: selectedDuplicateTripletRows.map(({ CMID, Key, datasetID }) => ({
              CMID,
              Key,
              datasetID,
            })),
          }),
        }
      );

      const responseText = await response.text();
      let payload = {};
      try {
        payload = responseText ? JSON.parse(responseText) : {};
      } catch (parseError) {
        payload = { error: responseText };
      }
      const failed = Array.isArray(payload.failed) ? payload.failed : [];
      if (failed.length > 0) {
        const message = [
          "Some duplicate USES ties could not be merged:",
          ...failed.map(formatDuplicateTripletMergeFailure),
        ].join("\n");
        setRoutineOutput(message);
        alert(message);
      } else if (!response.ok) {
        throw new Error(payload?.error || `Unable to merge duplicate USES ties (${response.status}).`);
      }

      setDuplicateTripletMergeConfirmOpen(false);
      setSelectedDuplicateTripletIds([]);
      if (payload.count) {
        alert(`Merged duplicate USES ties for ${payload.count} selected row(s).`);
        setLoading(false);
        await runDatabaseRoutine();
      }
    } catch (error) {
      const message = error?.message || "Unable to merge duplicate USES ties.";
      setRoutineOutput(message);
      alert(message);
    } finally {
      setLoading(false);
    }
  };

  const postponeAmbiguousTieUpdate = () => {
    closeAmbiguousTiesModal();
  };

  const previewMergeNodes = async () => {
    try {
      const keepCmid = (formData.s1_2 || "").trim();
      const discardCmid = (formData.s1_3 || "").trim();

      if (!keepCmid || !discardCmid) {
        alert("Both CMIDs are required.");
        return;
      }
      if (keepCmid === discardCmid) {
        alert("CMIDs to keep and discard cannot be the same.");
        return;
      }

      setLoading(true);
      const response = await fetch(`${apiBaseUrl()}/admin/merge-preview`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
        },
        body: JSON.stringify({ database, keepcmid: keepCmid, deletecmid: discardCmid }),
      });
      const preview = await response.json();
      if (!response.ok) throw new Error(preview.error || "Unable to preview merge.");
      setMergePreview(preview);
      setCyclicParentChoice("");
      setMergeConfirmOpen(true);
    } catch (error) {
      alert(error.message || "Unable to validate merge nodes.");
    } finally {
      setLoading(false);
    }
  };

  const [add_edit_delete_Nodeprops_Options, setDropdownOptions] = useState([]);
  const [nodePropsLookupComplete, setNodePropsLookupComplete] = useState(false);
  const [add_edit_delete_usesprops_Options, setDropdown1Options] = useState([]);
  const [add_edit_delete_usesprops_properties, setDropdown2Options] = useState([]);
  const [allowedContextualEditProperties, setAllowedContextualEditProperties] = useState(null);

  useEffect(() => {
    if (firstDropdownValue !== "add/edit/delete node property" && firstDropdownValue !== "delete node") {
      setDropdownOptions([]); // reset dropdown if not in this mode
      setNodePropsLookupComplete(false);
      return;
    }

    const option = formData.s1_1
    const cmid = formData.s1_2.trim();
    const pattern = /^(AM|CP|CL|SM|AD|SD)\d+$/;

    if (firstDropdownValue === "delete node") {
      setFormData((prevFormData) => (
        prevFormData.s1_7 === "" ? prevFormData : { ...prevFormData, s1_7: "" }
      ));
    }

    if (pattern.test(cmid)) {
      const fetchData = async () => {
        try {
          setNodePropsLookupComplete(false);
          const res = await fetch(`${apiBaseUrl()}/admin_add_edit_delete_nodeproperties?CMID=` + cmid + "&database=" + database + "&option=" + option, {
            //const res = await fetch("http://127.0.0.1:5001/admin_add_edit_delete_nodeproperties?CMID="+cmid+"&database="+database, {
            method: "GET",
            headers: {
              ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
            },
          });
          const data = await res.json();

          if (data.error) {
            alert("An error occurred: " + data.error);
            setNodePropsLookupComplete(false);
            return;
          }

          if (firstDropdownValue === "delete node") {
            const cmName = data?.r?.CMName || "";
            setFormData((prevFormData) => (
              prevFormData.s1_7 === cmName
                ? prevFormData
                : { ...prevFormData, s1_7: cmName }
            ));
            setNodePropsLookupComplete(true);
            return;
          }

          if (formData.s1_1 === "add") {
            setDropdownOptions(data.r1);
          } else if (formData.s1_1 === "edit" || formData.s1_1 === "delete") {
            setDropdownOptions(data.r);
          }
          setNodePropsLookupComplete(true);


        } catch (err) {
          setDropdownOptions([]); // reset on error
          setNodePropsLookupComplete(false);
        }
      };
      fetchData();
    } else {
      setDropdownOptions([]); // reset dropdown if input does not match
      setNodePropsLookupComplete(false);
    }
  }, [database, formData.s1_1, formData.s1_2, firstDropdownValue]);

  useEffect(() => {
    const isUsesMode =
      firstDropdownValue === "add/edit/delete USES property" ||
      firstDropdownValue === "delete USES relation" ||
      firstDropdownValue === "move USES tie";
    const isCategoryMergingMode =
      firstDropdownValue === "add/edit/delete CATEGORY MERGING property" ||
      firstDropdownValue === "delete CATEGORY MERGING relation" ||
      firstDropdownValue === "delete MERGING relation" ||
      firstDropdownValue === "move CATEGORY MERGING tie";

    if (!isUsesMode && !isCategoryMergingMode) {
      setDropdown1Options([]); // reset dropdown if not in this mode
      setDropdown2Options([]);
      return;
    }

    let cancelled = false;
    setDropdown1Options([])
    setDropdown2Options([]);
    setFormData(prevFormData => ({
      ...prevFormData,
      ...(firstDropdownValue === "add/edit/delete USES property"
        ? { s1_4: [], s1_8: "", s1_3: "" }
        : {}),
      s1_7: ""
    }));

    const cmid = formData.s1_2.trim();
    const pattern = /^(AM|SM|AD|SD)\d+$/;

    if (pattern.test(cmid)) {
      const fetchData = async () => {
        try {
          const endpoint = firstDropdownValue === "delete MERGING relation"
            ? "/admin_delete_merging_ties"
            : isCategoryMergingMode
              ? "/admin_add_edit_delete_category_merging_properties"
            : "/admin_add_edit_delete_usesproperties";
          const res = await fetch(`${apiBaseUrl()}${endpoint}?CMID=` + cmid + "&database=" + database, {
            //const res = await fetch("http://127.0.0.1:5001/admin_add_edit_delete_usesproperties?CMID="+cmid+"&database="+database, {
            method: "GET",
            headers: {
              ...(cred ? { Authorization: `Bearer ${cred}` } : {}),
            },
          });
          const data = await res.json();

          if (cancelled) return;

          if (data.error) {
            alert("An error occurred: " + data.error);
            return;
          }

          setDropdown1Options(data.r);
          setFormData(prevFormData => ({
            ...prevFormData,
            s1_4: data.r,
            s1_7: ""
          }));
          setDropdown2Options(data.r1)
          setAllowedContextualEditProperties(data.allowedEditProperties ?? null);

        } catch (err) {
          if (cancelled) return;
          setDropdown1Options([]); // reset on error
        }
      };
      fetchData();
    } else {
      setDropdown1Options([]); // reset dropdown if input does not match
    }
    return () => {
      cancelled = true;
    };
  }, [database, formData.s1_2, firstDropdownValue]);

  useEffect(() => {
    setRoutineParams((prev) => ({
      ...prev,
      user: user || "",
    }));
  }, [user]);

  useEffect(() => {
    if (visibleAdminKeys.length > 0 && !visibleAdminKeys.includes(firstDropdownValue)) {
      setFirstDropdownValue(visibleAdminKeys[0]);
      resetAdminForm();
    }
  }, [authLevel, firstDropdownValue, visibleAdminKeys]);

  useEffect(() => {
    if (firstDropdownValue === "lookup/edit users") {
      loadUserStatusSummary();
    }
  }, [firstDropdownValue]);

  useEffect(() => {
    if (isGlobalAdmin) {
      loadChangeReviews();
      loadChangeReviewPreference();
    } else {
      setPendingChangeReviews([]);
    }
  }, [database, cred, isGlobalAdmin]);

  useEffect(() => {
    if (firstDropdownValue === "review proposed changes") {
      loadChangeReviews({ showLoading: true });
    }
  }, [firstDropdownValue]);

  useEffect(() => {
    if (!isGlobalAdmin || processingReviewCount === 0) return undefined;
    const intervalId = window.setInterval(() => loadChangeReviews(), 3000);
    return () => window.clearInterval(intervalId);
  }, [database, cred, isGlobalAdmin, processingReviewCount]);

  const selectedLookupUser = userLookupResults.find(
    (row) => String(row.userid) === String(selectedLookupUserId)
  );
  const selectedLookupStats = selectedLookupUser?.updateStats?.total || {};
  const statusSummaryEntries = Object.entries(userStatusSummary).sort(([a], [b]) => a.localeCompare(b));
  const statusSummaryTotal = statusSummaryEntries.reduce((sum, [, count]) => sum + Number(count || 0), 0);


  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box
        sx={{
          p: { xs: 2, md: 3 },
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: 'stretch',
          gap: 2,
          bgcolor: "white",
          width: "100%",
          overflow: "visible",
        }}
      >
        <Box
          sx={{
            width: { xs: isSidebarOpen ? "100%" : 44, md: isSidebarOpen ? 320 : 44 },
            minWidth: { xs: isSidebarOpen ? "100%" : 44, md: isSidebarOpen ? 320 : 44 },
            border: "1px solid #d9d9d9",
            borderRadius: 1,
            flexShrink: 0,
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
            maxHeight: { xs: isSidebarOpen ? "70vh" : "none", md: "calc(100vh - 122px)" },
            position: { md: "sticky" },
            top: { md: 106 },
            transition: "width 0.2s ease, min-width 0.2s ease",
          }}
        >
          <Box sx={{ display: "flex", alignItems: "center", justifyContent: isSidebarOpen ? "space-between" : "center", px: 0.75, py: 0.5, borderBottom: "1px solid #ececec" }}>
            {isSidebarOpen && (
              <Typography sx={{ fontWeight: 700 }}>
                Admin Options
              </Typography>
            )}
            <Button
              size="small"
              onClick={() => setIsSidebarOpen((prev) => !prev)}
              sx={{ minWidth: 28, px: 0.5 }}
            >
              {isSidebarOpen ? <ChevronLeftIcon fontSize="small" /> : <ChevronRightIcon fontSize="small" />}
            </Button>
          </Box>

          {isSidebarOpen && (
            <>
              <Typography sx={{ px: 0.75, py: 0.5, fontSize: "0.78rem", color: "text.secondary", borderBottom: "1px solid #ececec" }}>
                {isGlobalAdmin
                  ? "Admin panel: these functions are intended for admin users to identify and fix problems in the database, add and modify users, and to initiate database integrity checks"
                  : "Owner-scoped editing tools for nodes and USES ties created by your account"}
              </Typography>
              <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
                <List disablePadding>
                  {sections.map((section) => (
                    <Box key={section.label}>
                      <ListItemButton
                        onClick={() => toggleSectionCollapse(section.label)}
                        sx={{ borderRadius: 1, mx: 0.5, my: 0, py: 0.15, minHeight: 26 }}
                      >
                        <ListItemText
                          primary={section.label}
                          sx={{ my: 0 }}
                          slotProps={{ primary: { fontWeight: 700, fontSize: "0.9rem", lineHeight: 1.15 } }}
                        />
                        <Typography variant="body2" sx={{ lineHeight: 1 }}>
                          {collapsedSections[section.label] ? "−" : "+"}
                        </Typography>
                      </ListItemButton>
                      <Collapse in={collapsedSections[section.label]} timeout="auto" unmountOnExit>
                        <List dense disablePadding>
                          {section.keys.map((key) => (
                            <ListItemButton
                              key={key}
                              selected={firstDropdownValue === key}
                              onClick={() => selectAdminOption(key)}
                              sx={{ borderRadius: 1, mx: 1, mb: 0, py: 0.05, pl: 2.25, minHeight: 22 }}
                            >
                              <ListItemText
                                primary={key === "review proposed changes"
                                  ? `review proposed changes (${pendingChangeReviews.length})`
                                  : routineOptionByKey[key]?.label || key}
                                sx={{ my: 0 }}
                                slotProps={{ primary: { fontSize: "0.88rem", lineHeight: 1.12 } }}
                              />
                            </ListItemButton>
                          ))}
                        </List>
                      </Collapse>
                    </Box>
                  ))}
                </List>
              </Box>
              {isGlobalAdmin && (
                <Box sx={{ p: 0.75, borderTop: "1px solid #ececec" }}>
                  <Button component={Link} to="/admin/metadata" variant="outlined" fullWidth>
                    Open Metadata Manager
                  </Button>
                </Box>
              )}
            </>
          )}
        </Box>

        <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", pr: { md: 1 } }}>
          {isGlobalAdmin && pendingChangeReviews.length > 0 && (
            <Box sx={{ p: 1.25, mb: 1, border: "1px solid #d9a400", bgcolor: "#fff8df", borderRadius: 1 }}>
              {pendingReviewCount > 0 && (
                <Typography>
                  {pendingReviewCount} proposed {pendingReviewCount === 1 ? "change is" : "changes are"} waiting for review in {database}.
                </Typography>
              )}
              {processingReviewCount > 0 && (
                <Typography sx={{ mt: pendingReviewCount > 0 ? 0.5 : 0 }}>
                  {processingReviewCount} approved {processingReviewCount === 1 ? "change is" : "changes are"} being finalized.
                </Typography>
              )}
              <Button
                variant="contained"
                color="warning"
                sx={{ mt: 1 }}
                onClick={() => setFirstDropdownValue("review proposed changes")}
              >
                Review and decide changes
              </Button>
            </Box>
          )}
          <Box sx={{ mb: 2 }}>
            <Typography sx={{ mt: 1, fontWeight: 600 }}>
              Selected option: {routineOptionByKey[firstDropdownValue]?.label || firstDropdownValue}
            </Typography>
          </Box>

          {firstDropdownValue === "add/edit/delete USES property" && (
            <Box sx={{ ml: 1 }}>
              <h4 style={{ color: "black", padding: "2px" }}>
                choose to add a new property or edit <br /> or delete an existing
                property :
              </h4>
              <RadioGroup
                row
                defaultValue="edit"
                name="uploadOption"
                sx={{ mb: 2 }}
                value={formData.s1_1}
                onChange={updateTiePropertyActionType}
              >
                <FormControlLabel value="add" control={<Radio />} label="add" />
                <FormControlLabel value="edit" control={<Radio />} label="edit" />
                <FormControlLabel
                  value="delete"
                  control={<Radio />}
                  label="delete"
                />
              </RadioGroup>
              {renderCmidInput({
                label: "CMID of Category",
                name: "s1_2",
                textFieldSx: { height: 22, fontSize: 12 },
              })}
              {add_edit_delete_usesprops_Options !== "" &&
                <>
                  <InputLabel id="api-results-label" style={{ color: "black" }}>
                    Choose USES tie to change
                  </InputLabel>
                  <Select
                    labelId="api-results-label"
                    name="s1_7"
                    sx={{ width: 300, height: 40, mb: 3 }}
                    value={formData.s1_7 || ""}
                    onChange={updateFormFieldValue}
                  >
                    {add_edit_delete_usesprops_Options.map(([n, r, d], index) => (
                      <MenuItem key={index} value={index + 1}>
                        {`${n.CMName} ---- USES Key: ${r.Key} --- ${d.CMName}`}
                      </MenuItem>
                    ))}
                  </Select>
                </>
              }

              {formData.s1_7 !== "" && add_edit_delete_usesprops_Options.length !== 0 && (
                <>
                  {(() => {
                    const [, r] = add_edit_delete_usesprops_Options[formData.s1_7 - 1];
                    let dropdown2Options = [];

                    if (formData.s1_1 === "edit" || formData.s1_1 === "delete") {
                      dropdown2Options = Object.keys(r);
                      if (formData.s1_1 === "edit") {
                        dropdown2Options = dropdown2Options.filter(key => key !== "logID");
                      }

                      if (formData.s1_1 === "delete") {
                        dropdown2Options = dropdown2Options.filter(key => key !== "logID" && key !== "Key" && key !== "Name" && key !== "label");
                      }
                    } else {
                      const rKeys = Object.keys(r);
                      dropdown2Options = add_edit_delete_usesprops_properties.filter(
                        (prop) => !rKeys.includes(prop)
                      );
                    }
                    dropdown2Options = filterUsesPropertyOptions(
                      dropdown2Options,
                      formData.s1_1
                    );
                    dropdown2Options = filterContextualEditProperties(
                      dropdown2Options, formData.s1_1, allowedContextualEditProperties
                    );
                    dropdown2Options = visibleUsesPropertyOptions(dropdown2Options);

                    return (
                      dropdown2Options.length !== 0 && (
                        <>
                          <InputLabel id="dropdown2-label" style={{ color: "black" }}>
                            Choose property to {formData.s1_1}
                          </InputLabel>
                          <Select
                            labelId="dropdown2-label"
                            name="s1_8"
                            sx={{ width: 300, height: 40, mb: 3 }}
                            value={formData.s1_8 || ""}
                            onChange={updateFormFieldValue}
                          >
                            {visiblePropertyOptions([...dropdown2Options].filter(option => option.toLowerCase() !== "id")).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
                              .map((option, index) => (
                                <MenuItem key={index} value={option}>
                                  {option}
                                </MenuItem>
                              ))}
                          </Select>

                          <Typography variant="body1" sx={{ mb: 1 }}>
                            Selected:
                            {(() => {
                              const value = add_edit_delete_usesprops_Options?.[formData.s1_7 - 1]?.[1]?.[formData.s1_8];

                              if (Array.isArray(value)) {
                                return ' ' + value
                                  .map(item => {
                                    if (typeof item === 'string') return item;
                                    else if (typeof item === 'object' && item !== null) {
                                      return item.label ?? JSON.stringify(item);
                                    }
                                    return String(item);
                                  })
                                  .join(' || ');
                              }

                              else if (typeof value === 'string') {
                                //return ' ' + value.replace(/,/g, '||');
                                return value;
                              }

                              return ' N/A';
                            })()}
                          </Typography>
                        </>
                      )
                    );
                  })()}
                </>
              )}
              {(formData.s1_1 === "add" || formData.s1_1 === "edit") && (
                <>
                  <InputLabel id="domain-label" style={{ color: "black " }}>
                    Property value ( use ' || ' to split values)
                  </InputLabel>
                  <TextField
                    name="s1_3"
                    value={formData.s1_3}
                    onChange={updateFormFieldValue}
                    sx={{ width: 300, height: 25, mb: 4, mt: 0 }}
                    variant="outlined"
                    margin="normal"
                    size="small"
                  />
                </>
              )}

              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={submitAdminAction}
                >
                  Submit{" "}
                </Button>
              </Box>
            </Box>
          )}

          {firstDropdownValue === "add/edit/delete CATEGORY MERGING property" && (
            <Box sx={{ ml: 1 }}>
              <h4 style={{ color: "black", padding: "2px" }}>
                choose to add a new property or edit <br /> or delete an existing
                property :
              </h4>
              <RadioGroup
                row
                defaultValue="edit"
                name="uploadOption"
                sx={{ mb: 2 }}
                value={formData.s1_1}
                onChange={updateTiePropertyActionType}
              >
                <FormControlLabel value="add" control={<Radio />} label="add" />
                <FormControlLabel value="edit" control={<Radio />} label="edit" />
                <FormControlLabel
                  value="delete"
                  control={<Radio />}
                  label="delete"
                />
              </RadioGroup>
              {renderCmidInput({
                label: "CMID of Category",
                name: "s1_2",
                textFieldSx: { height: 22, fontSize: 12 },
              })}
              {add_edit_delete_usesprops_Options !== "" &&
                <>
                  <InputLabel id="api-results-label" style={{ color: "black" }}>
                    Choose category merging tie to change
                  </InputLabel>
                  <Select
                    name="s1_7"
                    sx={{ width: 300, height: 40, mb: 3 }}
                    value={formData.s1_7 || ""}
                    onChange={updateFormFieldValue}
                  >
                    {add_edit_delete_usesprops_Options.map(([n, r, d], index) => (
                      <MenuItem key={index} value={index + 1}>
                        {`${d.CMName} ---- CATEGORY MERGING Key: ${r.Key || "NA"} --- ${n.CMName}`}
                      </MenuItem>
                    ))}
                  </Select>
                </>
              }

              {formData.s1_7 !== "" && add_edit_delete_usesprops_Options.length !== 0 && (
                <>
                  {(() => {
                    const [, r] = add_edit_delete_usesprops_Options[formData.s1_7 - 1];
                    const editableProps = ["stack", "Key"];
                    let dropdown2Options = [];

                    if (formData.s1_1 === "edit" || formData.s1_1 === "delete") {
                      dropdown2Options = Object.keys(r).filter((key) => editableProps.includes(key));
                    } else {
                      const rKeys = Object.keys(r);
                      dropdown2Options = editableProps.filter(
                        (prop) => !rKeys.includes(prop)
                      );
                    }

                    return (
                      dropdown2Options.length !== 0 && (
                        <>
                          <InputLabel id="dropdown2-label" style={{ color: "black" }}>
                            Choose property to {formData.s1_1}
                          </InputLabel>
                          <Select
                            name="s1_8"
                            sx={{ width: 300, height: 40, mb: 3 }}
                            value={formData.s1_8 || ""}
                            onChange={updateFormFieldValue}
                          >
                            {dropdown2Options.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
                              .map((option, index) => (
                                <MenuItem key={index} value={option}>
                                  {option}
                                </MenuItem>
                              ))}
                          </Select>

                          <Typography variant="body1" sx={{ mb: 1 }}>
                            Selected:
                            {(() => {
                              const value = add_edit_delete_usesprops_Options?.[formData.s1_7 - 1]?.[1]?.[formData.s1_8];
                              if (typeof value === "string") {
                                return ` ${value}`;
                              }
                              if (value === undefined || value === null || value === "") {
                                return " N/A";
                              }
                              return ` ${String(value)}`;
                            })()}
                          </Typography>
                        </>
                      )
                    );
                  })()}
                </>
              )}
              {(formData.s1_1 === "add" || formData.s1_1 === "edit") && (
                <>
                  <InputLabel id="domain-label" style={{ color: "black " }}>
                    Property value
                  </InputLabel>
                  <TextField
                    name="s1_3"
                    value={formData.s1_3}
                    onChange={updateFormFieldValue}
                    sx={{ width: 300, height: 25, mb: 4, mt: 0 }}
                    variant="outlined"
                    margin="normal"
                    size="small"
                  />
                </>
              )}

              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={submitAdminAction}
                >
                  Submit{" "}
                </Button>
              </Box>
            </Box>
          )}

          {firstDropdownValue === "add/edit/delete node property" && (
            <Box sx={{ ml: 1 }}>
              <h4 style={{ color: "black", padding: "2px" }}>
                choose to add a new property or edit <br /> or delete an existing
                property :
              </h4>
              <RadioGroup
                row
                defaultValue="edit"
                name="uploadOption"
                sx={{ mb: 2 }}
                value={formData.s1_1}
                onChange={updateActionType}
              >
                <FormControlLabel value="add" control={<Radio />} label="add" disabled={formData.s1_2.startsWith("CP") || formData.s1_2.startsWith("CL")} />
                <FormControlLabel value="edit" control={<Radio />} label="edit" />
                <FormControlLabel
                  value="delete"
                  control={<Radio />}
                  label="delete"
                  disabled={formData.s1_2.startsWith("CP") || formData.s1_2.startsWith("CL")}
                />
              </RadioGroup>
              {renderCmidInput({
                label: "CMID of Node",
                name: "s1_2",
                textFieldSx: { height: 25, padding: "0 0" },
              })}

              {add_edit_delete_Nodeprops_Options.length !== 0 &&
                (Array.isArray(add_edit_delete_Nodeprops_Options) ? (
                  // If it's an array
                  <>
                    <InputLabel id="api-results-label" style={{ color: "black" }}>
                      Choose property to add
                    </InputLabel>
                    <Select
                      name="s1_7"
                      sx={{ width: 300, height: 25, mb: 3 }}
                      value={formData.s1_7 || ""}
                      onChange={updateFormFieldValue}
                    >
                      {visiblePropertyOptions(add_edit_delete_Nodeprops_Options).map((value, index) => (
                        <MenuItem key={index} value={value}>
                          {value}
                        </MenuItem>
                      ))}
                    </Select>
                  </>
                ) : (
                  // If it's an object
                  Object.keys(add_edit_delete_Nodeprops_Options).length !== 0 && (
                    <>
                      <InputLabel id="api-results-label" style={{ color: "black" }}>
                        Choose property to change
                      </InputLabel>
                      <Select
                        name="s1_7"
                        sx={{ width: 300, height: 25, mb: 3 }}
                        value={formData.s1_7 || ""}
                        onChange={updateFormFieldValue}
                      >
                        {visiblePropertyOptions(Object.keys(add_edit_delete_Nodeprops_Options)).map((key, index) => (
                          <MenuItem key={index} value={key}>
                            {key}
                          </MenuItem>
                        ))}
                      </Select>
                      {formData.s1_7 && (
                        <Typography variant="body1" sx={{ mb: 1 }}>
                          Current value is : {formatAdminPropertyValue(add_edit_delete_Nodeprops_Options[formData.s1_7]) || "N/A"}
                        </Typography>
                      )}
                    </>
                  )
                ))}

              {formData.s1_1 === "add" &&
                nodePropsLookupComplete &&
                Array.isArray(add_edit_delete_Nodeprops_Options) &&
                add_edit_delete_Nodeprops_Options.length === 0 && (
                  <Typography variant="body2" sx={{ mb: 3, color: "text.secondary" }}>
                    No valid properties are available to add for this node.
                  </Typography>
                )}

              {(formData.s1_1 === "add" || formData.s1_1 === "edit") && (
                <>
                  <InputLabel id="domain-label" style={{ color: "black " }}>
                    Property value (use ' || ' to split values)
                  </InputLabel>
                  <TextField
                    name="s1_3"
                    value={formData.s1_3}
                    onChange={updateFormFieldValue}
                    sx={{ width: 300, height: 25, mb: 4, mt: 0 }}
                    variant="outlined"
                    size="small"
                    margin="normal"
                  />
                </>
              )}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={submitAdminAction}
                >
                  Submit{" "}
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "merge nodes" && (
            <Box sx={{ ml: 1 }}>
              {renderCmidInput({
                label: "ID to keep",
                name: "s1_2",
                textFieldSx: { height: 40 },
              })}
              {renderCmidInput({
                label: "ID to discard",
                name: "s1_3",
                textFieldSx: { height: 40 },
              })}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={previewMergeNodes}
                >
                  Submit{" "}
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "move USES tie" && (
            <Box sx={{ ml: 1 }}>
              {renderCmidInput({
                label: "CMID moving from",
                name: "s1_2",
                textFieldSx: { height: 40 },
              })}
              {add_edit_delete_usesprops_Options !== "" &&
                <>
                  <InputLabel id="api-results-label" style={{ color: "black" }}>
                    Choose USES tie to change
                  </InputLabel>
                  <Select
                    name="s1_7"
                    sx={{ width: 300, height: 40, mb: 3 }}
                    value={formData.s1_7 || ""}
                    onChange={updateFormFieldValue}
                  >
                    {add_edit_delete_usesprops_Options.map(([n, r, d], index) => (
                      <MenuItem key={index} value={JSON.stringify([n, r, d])}>
                        {`${n.CMName} ---- USES Key: ${r.Key} --- ${d.CMName}`}
                      </MenuItem>
                    ))}
                  </Select>
                </>
              }
              {renderCmidInput({
                label: "CMID moving to",
                name: "s1_3",
                textFieldSx: { height: 40 },
              })}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={checkForAmbiguousUsesTies}
                >
                  Move Ties{" "}
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "move CATEGORY MERGING tie" && (
            <Box sx={{ ml: 1 }}>
              {renderCmidInput({
                label: "CMID moving from",
                name: "s1_2",
                textFieldSx: { height: 40 },
              })}
              {add_edit_delete_usesprops_Options !== "" &&
                <>
                  <InputLabel id="api-results-label" style={{ color: "black" }}>
                    Choose category merging tie to change
                  </InputLabel>
                  <Select
                    name="s1_7"
                    sx={{ width: 300, height: 40, mb: 3 }}
                    value={formData.s1_7 || ""}
                    onChange={updateFormFieldValue}
                  >
                    {add_edit_delete_usesprops_Options.map(([n, r, d], index) => (
                      <MenuItem key={index} value={JSON.stringify([n, r, d])}>
                        {`${d.CMName} ---- CATEGORY MERGING Key: ${r.Key || "NA"} --- ${n.CMName}`}
                      </MenuItem>
                    ))}
                  </Select>
                </>
              }
              {renderCmidInput({
                label: "CMID moving to",
                name: "s1_3",
                textFieldSx: { height: 40 },
              })}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={submitAdminAction}
                >
                  Submit{" "}
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "add credible comment" && (
            <Box sx={{ ml: 1 }}>
              <h4 style={{ color: "black", padding: "2px" }}>
                Is the value credible?
              </h4>
              <RadioGroup
                defaultValue="TRUE"
                name="uploadOption"
                sx={{ mb: 2 }}
                value={formData.s1_1}
                onChange={updateActionType}
              >
                <FormControlLabel value="TRUE" control={<Radio />} label="TRUE" />
                <FormControlLabel value="FALSE" control={<Radio />} label="FALSE" />
              </RadioGroup>
              {renderCmidInput({
                label: "ID of node connected to relationship",
                name: "s1_2",
                textFieldSx: { height: 40 },
              })}
              <InputLabel id="domain-label" style={{ color: "black " }}>
                Reason why this comment is necessary
              </InputLabel>
              <TextField
                name="s1_3"
                value={formData.s1_3}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 4, mt: 0 }}
                variant="outlined"
                margin="normal"
                size="small"
              />
            </Box>
          )
          }

          {firstDropdownValue === "delete node" && (
            <Box sx={{ ml: 1 }}>
              {renderCmidInput({
                label: "CMID of node to delete",
                name: "s1_2",
                textFieldSx: { height: 40 },
              })}
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={submitAdminAction}
                >
                  Submit{" "}
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "delete USES relation" && (
            <Box sx={{ ml: 1 }}>
              {renderCmidInput({
                label: "CMID of category",
                name: "s1_2",
                textFieldSx: { height: 40 },
              })}
              {add_edit_delete_usesprops_Options !== "" &&
                <>
                  <InputLabel id="api-results-label" style={{ color: "black" }}>
                    Choose USES tie to change
                  </InputLabel>
                  <Select
                    name="s1_7"
                    sx={{ width: 300, height: 40, mb: 3 }}
                    value={formData.s1_7 || ""}
                    onChange={updateFormFieldValue}
                  >
                    {add_edit_delete_usesprops_Options.map(([n, r, d], index) => (
                      <MenuItem key={index} value={JSON.stringify([n, r, d])}>
                        {`${n.CMName} ---- USES Key: ${r.Key} --- ${d.CMName}`}
                      </MenuItem>
                    ))}
                  </Select>
                </>
              }
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={submitAdminAction}
                >
                  Submit{" "}
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "delete CATEGORY MERGING relation" && (
            <Box sx={{ ml: 1 }}>
              {renderCmidInput({
                label: "CMID of category",
                name: "s1_2",
                textFieldSx: { height: 40 },
              })}
              {add_edit_delete_usesprops_Options !== "" &&
                <>
                  <InputLabel id="api-results-label" style={{ color: "black" }}>
                    Choose category merging tie to change
                  </InputLabel>
                  <Select
                    name="s1_7"
                    sx={{ width: 300, height: 40, mb: 3 }}
                    value={formData.s1_7 || ""}
                    onChange={updateFormFieldValue}
                  >
                    {add_edit_delete_usesprops_Options.map(([n, r, d], index) => (
                      <MenuItem key={index} value={JSON.stringify([n, r, d])}>
                        {`${d.CMName} ---- CATEGORY MERGING Key: ${r.Key || "NA"} --- ${n.CMName}`}
                      </MenuItem>
                    ))}
                  </Select>
                </>
              }
              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={submitAdminAction}
                >
                  Submit{" "}
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "delete MERGING relation" && (
            <Box sx={{ ml: 1 }}>
              {renderCmidInput({ label: "CMID of dataset or stack", name: "s1_2", textFieldSx: { height: 40 } })}
              {add_edit_delete_usesprops_Options.length > 0 && <>
                <InputLabel style={{ color: "black" }}>Choose MERGING tie to delete</InputLabel>
                <Select name="s1_7" sx={{ width: 360, height: 40, mb: 3 }} value={formData.s1_7 || ""} onChange={updateFormFieldValue}>
                  {add_edit_delete_usesprops_Options.map(([n, r, d], index) => (
                    <MenuItem key={index} value={JSON.stringify([n, r, d])}>{`${n.CMName} -> ${d.CMName}`}</MenuItem>
                  ))}
                </Select>
              </>}
              <Button variant="contained" onClick={submitAdminAction}>Submit</Button>
            </Box>
          )}

          {firstDropdownValue === "create new domain" && (
            <Box sx={{ ml: 1 }}>
              <Typography sx={{ maxWidth: 720, mb: 2 }}>
                Domain creation now lives in the Metadata Manager. That workflow supports the full LABEL metadata schema and now creates the matching Neo4j full-text index on <code>normNames</code>.
              </Typography>
              <Button component={Link} to="/admin/metadata" variant="contained">
                Open Metadata Manager
              </Button>
            </Box>
          )
          }

          {/* {firstDropdownValue === "add foci" && (
   <Box sx={{ ml: 1 }}>
   <InputLabel id="domain-label" style={{ color: "black " }}>
   CMID of DATASET to add foci to
   </InputLabel>
   <TextField
     name="s1_2"
     value={formData.s1_2}
     onChange={updateFormFieldValue}
     sx={{ width: 300, height: 40, mb : 3 }}
     variant="outlined"
     margin="normal"
   />
   <InputLabel id="domain-label" style={{ color: "black " }}>
   CMID of foci to add
   </InputLabel>
   <TextField
     name="s1_3"
     value={formData.s1_3}
     onChange={updateFormFieldValue}
     sx={{ width: 300, height: 40, mb: 4 }}
     variant="outlined"
     margin="normal"
   />
 </Box>
)
} */}

          {firstDropdownValue === "lookup/edit users" && (
            <Box sx={{ ml: 1, width: "100%", minWidth: 0, pb: 3 }}>
              <Box
                sx={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 1,
                  alignItems: "center",
                  mb: 2,
                  px: 1.25,
                  py: 1,
                  border: "1px solid #d9d9d9",
                  borderRadius: 1,
                  backgroundColor: "#f7f7f7",
                }}
              >
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  User totals:
                </Typography>
                <Typography variant="body2">
                  Total {statusSummaryTotal}
                </Typography>
                {statusSummaryEntries.map(([status, count]) => (
                  <Typography key={status} variant="body2">
                    {status} {count}
                  </Typography>
                ))}
              </Box>
              <Typography variant="body1" sx={{ mb: 1 }}>
                Search by user ID, username, email, first name, or last name.
              </Typography>
              <Box sx={{ display: "flex", gap: 1, alignItems: "center", mb: 2, flexWrap: "wrap" }}>
                <TextField
                  value={userLookupQuery}
                  onChange={(e) => setUserLookupQuery(e.target.value)}
                  label="Lookup"
                  size="small"
                  sx={{ width: 360 }}
                />
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={lookupUsers}
                >
                  Search Users
                </Button>
              </Box>

              {userLookupResults.length > 0 && (
                <Box
                  sx={{
                    width: "100%",
                    minWidth: 0,
                    mb: 2,
                    border: "1px solid #d9d9d9",
                    borderRadius: 1,
                    backgroundColor: "#fff",
                    overflow: "hidden",
                  }}
                >
                  <DataGrid
                    autoHeight
                    density="compact"
                    disableEval
                    rows={userLookupResults}
                    columns={userLookupColumns}
                    getRowId={(row) => row.userid}
                    filterModel={userLookupFilterModel}
                    onFilterModelChange={setUserLookupFilterModel}
                    columnVisibilityModel={userLookupColumnVisibilityModel}
                    onColumnVisibilityModelChange={setUserLookupColumnVisibilityModel}
                    pageSizeOptions={[5, 10, 20, 50]}
                    checkboxSelection={false}
                    disableRowSelectionOnClick={false}
                    disableColumnResize={false}
                    rowSelectionModel={{ type: 'include', ids: new Set(selectedLookupUserId ? [selectedLookupUserId] : []) }}
                    disableRowSelectionExcludeModel
                    showToolbar
                    slots={{ toolbar: GridToolbar }}
                    slotProps={{
                      toolbar: {
                        showQuickFilter: true,
                        csvOptions: { disableToolbarButton: true },
                        printOptions: { disableToolbarButton: true },
                      },
                    }}
                    initialState={{
                      pagination: {
                        paginationModel: { page: 0, pageSize: 10 },
                      },
                    }}
                    onRowSelectionModelChange={(newSelection) => {
                      const selected = newSelection.ids.values().next().value;
                      if (!selected) return;
                      const row = userLookupResults.find((item) => String(item.userid) === String(selected));
                      if (row) {
                        hydrateUserEditForm(row);
                      }
                    }}
                    sx={{
                      border: 0,
                      '& .MuiDataGrid-columnHeaders': {
                        fontSize: '0.82rem',
                      },
                      '& .MuiDataGrid-cell': {
                        fontSize: '0.8rem',
                        py: 0.25,
                      },
                      '& .MuiDataGrid-toolbarContainer': {
                        justifyContent: 'space-between',
                        gap: 1,
                        px: 1,
                        py: 0.75,
                        borderBottom: '1px solid #ececec',
                      },
                      '& .MuiDataGrid-footerContainer': {
                        minHeight: 44,
                      },
                    }}
                  />
                </Box>
              )}

              {selectedLookupUser && (
                <Box sx={{ border: "1px solid #d9d9d9", borderRadius: 1, p: 2, mb: 2, backgroundColor: "#fafafa" }}>
                  <Typography variant="h6" sx={{ mb: 1 }}>
                    Edit User {selectedLookupUser.userid}
                  </Typography>
                  <Typography variant="body2" sx={{ mb: 1 }}>
                    Update stats:
                    {" "}Total {selectedLookupStats.totalActions || 0}
                    {" | "}Created Nodes {selectedLookupStats.createdNodes || 0}
                    {" | "}Updated Nodes {selectedLookupStats.updatedNodes || 0}
                    {" | "}Updated Relationships {selectedLookupStats.updatedRelationships || 0}
                    {" | "}Deleted {selectedLookupStats.deletedObjects || 0}
                  </Typography>
                  <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 1.5 }}>
                    <TextField label="First Name" name="first" value={userEditForm.first} onChange={updateUserEditField} size="small" />
                    <TextField label="Last Name" name="last" value={userEditForm.last} onChange={updateUserEditField} size="small" />
                    <TextField label="Username" name="username" value={userEditForm.username} onChange={updateUserEditField} size="small" />
                    <TextField label="Email" name="email" value={userEditForm.email} onChange={updateUserEditField} size="small" />
                    <TextField label="Database (e.g., sociomap|archamap)" name="database" value={userEditForm.database} onChange={updateUserEditField} size="small" />
                    <TextField label="Intended Use" name="intendedUse" value={userEditForm.intendedUse} onChange={updateUserEditField} size="small" />
                    <Select
                      name="access"
                      value={userEditForm.access}
                      onChange={updateUserEditField}
                      size="small"
                    >
                      <MenuItem value="enabled">enabled</MenuItem>
                      <MenuItem value="pending">pending</MenuItem>
                      <MenuItem value="disabled">disabled</MenuItem>
                    </Select>
                    <Select
                      name="role"
                      value={userEditForm.role}
                      onChange={updateUserEditField}
                      size="small"
                    >
                      <MenuItem value="user">user</MenuItem>
                      <MenuItem value="admin">admin</MenuItem>
                    </Select>
                  </Box>
                  <Box sx={{ mt: 2 }}>
                    <Button
                      variant="contained"
                      sx={{
                        backgroundColor: "black",
                        color: "white",
                        "&:hover": {
                          backgroundColor: "green",
                        },
                      }}
                      onClick={saveUserEdit}
                    >
                      Save User Changes
                    </Button>
                  </Box>
                </Box>
              )}
            </Box>
          )}

          {firstDropdownValue === "create new user" && (
            <Box sx={{ ml: 1 }}>
              <InputLabel id="domain-label" style={{ color: "black " }}>
                username   </InputLabel>
              <TextField
                name="s1_2"
                value={formData.s1_2}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 3, mt: 0 }}
                variant="outlined"
                margin="normal"
                size="small"
              />
              <InputLabel id="domain-label" style={{ color: "black " }}>
                first name   </InputLabel>
              <TextField
                name="s1_3"
                value={formData.s1_3}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 3, mt: 0 }}
                variant="outlined"
                margin="normal"
                size="small"
              />
              <InputLabel id="domain-label" style={{ color: "black " }}>
                last name   </InputLabel>
              <TextField
                name="s1_4"
                value={formData.s1_4}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 3, mt: 0 }}
                variant="outlined"
                margin="normal"
              />
              <InputLabel id="domain-label" style={{ color: "black " }}>
                email   </InputLabel>
              <TextField
                name="s1_5"
                value={formData.s1_5}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 3, mt: 1 }}
                variant="outlined"
                margin="normal"
                size="small"
              />
              <InputLabel id="domain-label" style={{ color: "black " }}>Select role:</InputLabel>
              <br />
              <Select
                labelId="domain-label"
                id="domain"
                name="s1_7"
                value={formData.s1_7}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 3 }}
                margin="normal"
              >
                <MenuItem value={"user"}>user</MenuItem>
                <MenuItem value={"admin"}>admin</MenuItem>
              </Select>
              <InputLabel id="domain-label" style={{ color: "black " }}>
                password   </InputLabel>
              <TextField
                name="s1_6"
                type="password"
                value={formData.s1_6}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 3, mt: 0 }}
                variant="outlined"
                margin="normal"
              />
              <Box sx={{ mt: 1 }}>
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": { backgroundColor: "green" },
                  }}
                  onClick={createAdminUser}
                >
                  Submit New User
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "change user password" && (
            <Box sx={{ ml: 1 }}>
              <InputLabel id="domain-label" style={{ color: "black " }}>
                username
              </InputLabel>
              <TextField
                name="s1_2"
                value={formData.s1_2}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 3 }}
                variant="outlined"
                margin="normal"
                size="small"
              />
              <InputLabel id="domain-label" style={{ color: "black " }}>
                new password
              </InputLabel>
              <TextField
                name="s1_3"
                type="password"
                value={formData.s1_3}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40, mb: 4 }}
                variant="outlined"
                margin="normal"
                size="small"
              />
              <Box sx={{ mt: 1 }}>
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={requestPasswordChangeConfirmation}
                >
                  Submit Password Change
                </Button>
              </Box>
            </Box>
          )
          }

          {firstDropdownValue === "CSV database backup" && (
            <Box sx={{ ml: 1 }}>
              <InputLabel id="domain-label" style={{ color: "black " }}>Choose label</InputLabel>
              <br />
              <Select
                labelId="domain-label"
                id="domain"
                name="s1_7"
                value={formData.s1_7}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40 }}
                margin="normal"
              >
                <MenuItem value={"ANY DOMAIN"}>ANY DOMAIN</MenuItem>
                <MenuItem value={"DATASET"}>DATASET</MenuItem>
                <MenuItem value={"AREA"}>AREA</MenuItem>
                <MenuItem value={"ETHNICITY"}>ETHNICITY</MenuItem>
                <MenuItem value={"GENERIC"}>GENERIC</MenuItem>
                <MenuItem value={"LANGUOID"}>LANGUOID</MenuItem>
                <MenuItem value={"RELIGION"}>RELIGION</MenuItem>
                <MenuItem value={"USER"}>USER</MenuItem>
                <MenuItem value={"VARIABLE"}>VARIABLE</MenuItem>
              </Select>
            </Box>
          )
          }

          {firstDropdownValue === "fix USES defined relationships" && (
            <Box sx={{ ml: 1, mb: 1 }}>
              <InputLabel id="domain-label" style={{ color: "black " }}>Choose label</InputLabel>
              <br />
              <Select
                labelId="domain-label"
                id="domain"
                name="s1_7"
                value={formData.s1_7}
                onChange={updateFormFieldValue}
                sx={{ width: 300, height: 40 }}
                margin="normal"
              >
                <MenuItem value={"CONTAINS"}>CONTAINS</MenuItem>
                <MenuItem value={"AREA_OF"}>AREA_OF</MenuItem>
                <MenuItem value={"LANGUOID_OF"}>LANGUOID_OF</MenuItem>
                <MenuItem value={"RELIGION_OF"}>RELIGION_OF</MenuItem>

              </Select>
            </Box>
          )
          }
          {isDatabaseRoutineSelected && (
            <Box sx={{ ml: 1, maxWidth: 900 }}>
              <Typography variant="h6" sx={{ mb: 1 }}>
                Routine Runner: {routineOptionByKey[firstDropdownValue]?.label || firstDropdownValue}
              </Typography>
              <Typography variant="body2" sx={{ mb: 2 }}>
                Runs routine endpoint `/routines/{firstDropdownValue}/{database}`.
              </Typography>

              <InputLabel sx={{ color: "black" }}>Return type</InputLabel>
              <Select
                name="return_type"
                value={routineParams.return_type}
                onChange={updateRoutineParam}
                sx={{ width: 300, height: 40, mb: 2 }}
              >
                <MenuItem value="data">data</MenuItem>
                <MenuItem value="info">info</MenuItem>
              </Select>

              {(firstDropdownValue === "noUSES" || firstDropdownValue === "checkUSES") && (
                <>
                  <InputLabel sx={{ color: "black" }}>Save results to DB</InputLabel>
                  <Select
                    name="save"
                    value={routineParams.save}
                    onChange={updateRoutineParam}
                    sx={{ width: 300, height: 40, mb: 2 }}
                  >
                    <MenuItem value="true">true</MenuItem>
                    <MenuItem value="false">false</MenuItem>
                  </Select>
                </>
              )}

              {firstDropdownValue === "validateJSON" && (
                <>
                  <InputLabel sx={{ color: "black" }}>JSON property</InputLabel>
                  <Select
                    name="property"
                    value={routineParams.property}
                    onChange={updateRoutineParam}
                    sx={{ width: 300, height: 40, mb: 2 }}
                  >
                    <MenuItem value="parentContext">parentContext</MenuItem>
                    <MenuItem value="geoCoords">geoCoords</MenuItem>
                  </Select>
                </>
              )}

              {firstDropdownValue === "updateUSES" && (
                <>
                  <InputLabel sx={{ color: "black" }}>CMID (optional)</InputLabel>
                  <TextField
                    name="cmid"
                    value={routineParams.cmid}
                    onChange={updateRoutineParam}
                    sx={{ width: 300, mb: 1 }}
                    size="small"
                    placeholder="Leave blank to run for entire database"
                  />
                  <Typography variant="caption" sx={{ display: "block", mb: 2 }}>
                    Uses the current admin page database (`{database}`). Provide one CMID to scope the run.
                  </Typography>
                </>
              )}

              {firstDropdownValue === "reportChanges" && (
                <>
                  <InputLabel sx={{ color: "black" }}>Start date (YYYY-MM-DD)</InputLabel>
                  <TextField
                    name="dateStart"
                    value={routineParams.dateStart}
                    onChange={updateRoutineParam}
                    sx={{ width: 300, mb: 2 }}
                    size="small"
                  />
                  <InputLabel sx={{ color: "black" }}>End date (YYYY-MM-DD)</InputLabel>
                  <TextField
                    name="dateEnd"
                    value={routineParams.dateEnd}
                    onChange={updateRoutineParam}
                    sx={{ width: 300, mb: 2 }}
                    size="small"
                  />
                  <InputLabel sx={{ color: "black" }}>Action</InputLabel>
                  <TextField
                    name="action"
                    value={routineParams.action}
                    onChange={updateRoutineParam}
                    sx={{ width: 300, mb: 2 }}
                    size="small"
                  />
                  <InputLabel sx={{ color: "black" }}>User</InputLabel>
                  <TextField
                    name="user"
                    value={routineParams.user}
                    onChange={updateRoutineParam}
                    sx={{ width: 300, mb: 2 }}
                    size="small"
                  />
                </>
              )}

              {firstDropdownValue === "is_valid_json" && (
                <>
                  <InputLabel sx={{ color: "black" }}>Value to validate</InputLabel>
                  <TextField
                    name="value"
                    value={routineParams.value}
                    onChange={updateRoutineParam}
                    sx={{ width: "100%", maxWidth: 700, mb: 2 }}
                    size="small"
                    multiline
                    minRows={3}
                  />
                </>
              )}

              <Box sx={{ display: "flex", justifyContent: "flex-start", pb: 2 }}>
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={runDatabaseRoutine}
                >
                  Run Routine
                </Button>
              </Box>

              {isDuplicateTripletsRoutine && routineDataRows.length > 0 && (
                <Box sx={{ display: "flex", justifyContent: "flex-start", pb: 2 }}>
                  <Button
                    variant="contained"
                    disabled={selectedDuplicateTripletRows.length === 0 || loading}
                    sx={{
                      backgroundColor: "black",
                      color: "white",
                      "&:hover": {
                        backgroundColor: "green",
                      },
                    }}
                    onClick={() => setDuplicateTripletMergeConfirmOpen(true)}
                  >
                    MERGE
                  </Button>
                </Box>
              )}

              <InputLabel sx={{ color: "black" }}>Output</InputLabel>
              {routineDataRows.length > 0 && routineDataColumns.length > 0 ? (
                <Box sx={{ width: "100%", maxWidth: 1100, mb: 2 }}>
                  {routineDataTitle && (
                    <Typography variant="subtitle1" sx={{ mb: 1, fontWeight: 700 }}>
                      {routineDataTitle}
                    </Typography>
                  )}
                  {routineSummaryRows.length > 0 && (
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 2, mb: 1 }}>
                      {routineSummaryRows.map((summary) => (
                        <Typography key={summary.key} variant="body2">
                          <strong>{summary.key}:</strong> {summary.value}
                        </Typography>
                      ))}
                    </Box>
                  )}
                  <DataGrid
                    rows={routineDataRows}
                    columns={routineDataColumns}
                    disableEval
                    checkboxSelection={isDuplicateTripletsRoutine}
                    rowSelectionModel={{ type: 'include', ids: new Set(isDuplicateTripletsRoutine ? selectedDuplicateTripletIds : []) }}
                    disableRowSelectionExcludeModel
                    onRowSelectionModelChange={(newSelectionModel) => {
                      if (isDuplicateTripletsRoutine) {
                        setSelectedDuplicateTripletIds(Array.from(newSelectionModel.ids));
                      }
                    }}
                    autoHeight
                    disableRowSelectionOnClick
                    showToolbar
                    slots={{ toolbar: GridToolbar }}
                    initialState={{
                      pagination: {
                        paginationModel: { pageSize: 25 },
                      },
                    }}
                    pageSizeOptions={[10, 25, 50, 100]}
                    sx={{
                      '& .MuiDataGrid-columnHeaders': {
                        backgroundColor: '#f5f5f5',
                        fontWeight: 'bold',
                      },
                      '& .MuiDataGrid-cell': {
                        whiteSpace: 'normal',
                        lineHeight: 1.4,
                      },
                    }}
                  />
                </Box>
              ) : (
                <TextField
                  value={routineOutput}
                  placeholder="Routine output will appear here."
                  sx={{ width: "100%", maxWidth: 900, mb: 2 }}
                  multiline
                  minRows={8}
                  slotProps={{ input: { readOnly: true } }}
                />
              )}
            </Box>
          )}
          {firstDropdownValue === "review proposed changes" && (
            <Box sx={{ ml: 1, width: "100%", maxWidth: 1100 }}>
              <Typography variant="h6" sx={{ mb: 1 }}>
                Proposed changes for {database}
              </Typography>
              <Typography sx={{ mb: 2 }}>
                Approvals start immediately and finish after the required integrity checks complete. Finalizing changes refresh automatically.
              </Typography>
              {changeReviewNotice && (
                <Typography role="status" sx={{ mb: 2, color: "success.dark", fontWeight: 600 }}>
                  {changeReviewNotice}
                </Typography>
              )}
              <FormControlLabel
                control={(
                  <Switch
                    checked={changeReviewEmailEnabled}
                    onChange={(event) => updateChangeReviewPreference(event.target.checked)}
                  />
                )}
                label={`Email me about new ${database} review requests`}
              />
              {!changeReviewEmailDeliveryEnabled && (
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                  Review-email delivery is currently paused system-wide. This preference will apply when delivery is enabled.
                </Typography>
              )}
              <Box sx={{ mt: 1, mb: 2 }}>
                <Button variant="outlined" onClick={() => loadChangeReviews({ showLoading: true })}>
                  Refresh queue
                </Button>
              </Box>
              {pendingChangeReviews.length === 0 ? (
                <Typography>No proposed changes are waiting for review.</Typography>
              ) : (
                <TableContainer component={Paper}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Submitted</TableCell>
                        <TableCell>User</TableCell>
                        <TableCell>Action</TableCell>
                        <TableCell>Target</TableCell>
                        <TableCell>Change details</TableCell>
                        <TableCell>Review status</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {pendingChangeReviews.map((review) => (
                        <TableRow key={review.requestId}>
                          <TableCell>{review.submittedAt}</TableCell>
                          <TableCell>{review.submitterName || review.submittedBy}</TableCell>
                          <TableCell>{review.action}</TableCell>
                          <TableCell>{review.targetCmid}</TableCell>
                          <TableCell sx={{ maxWidth: 360, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>
                              {formatChangeReviewProposal(review)}
                            </Typography>
                            <Box component="dl" sx={{ display: "grid", gridTemplateColumns: "max-content 1fr", columnGap: 1.5, rowGap: 0.5, m: 0, mt: 1 }}>
                              {getChangeReviewDetails(review).map((detail) => (
                                <Box key={detail.label} sx={{ display: "contents" }}>
                                  <Typography component="dt" variant="caption" sx={{ fontWeight: 700 }}>
                                    {detail.label}
                                  </Typography>
                                  <Typography component="dd" variant="caption" sx={{ m: 0 }}>
                                    {detail.value}
                                  </Typography>
                                </Box>
                              ))}
                            </Box>
                            {review.authorizationReason && (
                              <Typography variant="caption" component="div" sx={{ mt: 1, color: "text.secondary" }}>
                                Gate result: {review.authorizationReason}
                              </Typography>
                            )}
                            {review.lastError && (
                              <Typography variant="caption" component="div" sx={{ mt: 1, color: "error.main" }}>
                                Last apply error: {review.lastError}
                              </Typography>
                            )}
                          </TableCell>
                          <TableCell>
                            {review.status === "processing" ? (
                              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <CircularProgress size={18} />
                                <Typography variant="body2">Finalizing integrity checks…</Typography>
                              </Box>
                            ) : (
                              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                                <Button
                                  size="small"
                                  color="success"
                                  variant="contained"
                                  disabled={changeReviewDecisionInFlight === review.requestId}
                                  onClick={() => decideChangeReview(review.requestId, "approve")}
                                >
                                  {changeReviewDecisionInFlight === review.requestId ? "Starting…" : "Approve"}
                                </Button>
                                <Button
                                  size="small"
                                  color="error"
                                  variant="outlined"
                                  disabled={changeReviewDecisionInFlight === review.requestId}
                                  onClick={() => {
                                    setRejectReview(review);
                                    setRejectComment("");
                                  }}
                                >
                                  Reject
                                </Button>
                              </Box>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </Box>
          )}
          {firstDropdownValue === "approve new users" && (
            <div>
              <Typography variant="p">Check for new users and approve them:</Typography>

              <Box
                sx={{
                  display: 'flex',
                  justifyContent: 'flex-start',
                  padding: 2
                }}
              >
                <Button
                  variant="contained"
                  sx={{
                    backgroundColor: "black",
                    color: "white",
                    "&:hover": {
                      backgroundColor: "green",
                    },
                  }}
                  onClick={loadPendingUsersForApproval}
                >
                  Check for new users{" "}
                </Button>
              </Box>

              <Box sx={{
                display: 'flex',
                flexDirection: 'column',
              }}>
                {users.length > 0 && <DataGrid
                  disableEval
                  sx={{
                    border: "1px solid #d9d9d9",
                    backgroundColor: "#fff",
                    '& .MuiDataGrid-columnHeaders': {
                      fontSize: '0.82rem',
                    },
                    '& .MuiDataGrid-cell': {
                      fontSize: '0.8rem',
                      py: 0.25,
                    },
                  }}
                  autoHeight
                  density="compact"
                  rows={users}
                  columns={columns}
                  pageSizeOptions={[5, 10, 20]}
                  initialState={{
                    pagination: {
                      paginationModel: { page: 0, pageSize: 10 },
                    },
                  }}
                  checkboxSelection
                  disableRowSelectionExcludeModel
                  onRowSelectionModelChange={(newSelectionModel) => {
                    updateSelectedUserIds(Array.from(newSelectionModel.ids));
                  }}
                  getRowId={(row) => row.userid}
                />
                }
              </Box>
              {
                selectedUserIds.length > 0 &&
                <Box
                  sx={{
                    display: 'flex',
                    justifyContent: 'flex-start',
                    padding: 2
                  }}
                >
                  <Button
                    variant="contained"
                    sx={{
                      backgroundColor: "black",
                      color: "white",
                      "&:hover": {
                        backgroundColor: "green",
                      },
                    }}
                    onClick={approveSelectedUsers}
                  >
                    Approve users{" "}
                  </Button>
                </Box>
              }
              <Dialog open={popen} onClose={closeApprovalDialog}>
                <DialogContent>
                  <p>{CMIDText}</p>
                </DialogContent>
              </Dialog>
            </div>)}
        </Box>
      </Box>

      {loading && (
        <div style={{
          position: "fixed",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          zIndex: 1300,
        }}>
          <CircularProgress />
        </div>
      )}

      <Dialog open={mergeConfirmOpen} onClose={() => setMergeConfirmOpen(false)}>
        <DialogTitle>Confirm Merge Nodes</DialogTitle>
        <DialogContent>
          <Typography component="div" sx={{ mb: 2, color: "text.primary" }}>
            Please confirm you want to merge these nodes:
          </Typography>
          <Typography component="div" sx={{ color: "text.primary" }}><strong>Keep:</strong> {mergePreview.keep?.CMID} - {mergePreview.keep?.CMName}</Typography>
          <Typography component="div" sx={{ color: "text.primary" }}><strong>Discard:</strong> {mergePreview.discard?.CMID} - {mergePreview.discard?.CMName}</Typography>
          <Typography component="div" sx={{ mt: 2, color: "text.primary" }}><strong>Primary domain:</strong> {mergePreview.keep?.primaryDomain}</Typography>
          {mergePreview.cyclicParentReferences?.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Typography id="cyclic-parent-question">
                This merge would make a category its own parent. Remove the cyclical CONTAINS parent references?
              </Typography>
              <RadioGroup aria-labelledby="cyclic-parent-question" value={cyclicParentChoice}
                onChange={(event) => setCyclicParentChoice(event.target.value)}>
                <FormControlLabel value="yes" control={<Radio />} label="Yes, remove them" />
                <FormControlLabel value="no" control={<Radio />} label="No, keep them and continue the merge" />
              </RadioGroup>
              <Typography variant="body2">
                Yes removes only the parent and matching parentContext entries that become self-references.
                Other parents and event details are preserved.
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMergeConfirmOpen(false)}>Cancel</Button>
          <Button
            color="success"
            variant="contained"
            disabled={loading || (mergePreview.cyclicParentReferences?.length > 0 && !cyclicParentChoice)}
            onClick={() => {
              setMergeConfirmOpen(false);
              submitAdminAction({
                s1_2: mergePreview.keep.CMID,
                s1_3: mergePreview.discard.CMID,
                cyclicParentToken: mergePreview.cyclicParentToken,
                ...(mergePreview.cyclicParentReferences?.length > 0
                  ? { removeCyclicParents: cyclicParentChoice === "yes" } : {}),
              });
            }}
          >
            Confirm Merge
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={submittedReviewOpen} onClose={() => saveRequesterApprovalNotification(false)}>
        <DialogTitle>Changes submitted for review</DialogTitle>
        <DialogContent>
          <Typography component="div" sx={{ mb: 1.5, color: "text.primary" }}>
            Your changes have been submitted for review.
          </Typography>
          <Typography component="div" sx={{ color: "text.primary" }}>
            Would you like to be emailed at the address on file when the changes have been approved?
          </Typography>
          {submittedReview?.requestId && (
            <Typography variant="caption" component="div" sx={{ mt: 2, color: "text.secondary" }}>
              Request {submittedReview.requestId}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => saveRequesterApprovalNotification(false)}>No thanks</Button>
          <Button
            color="success"
            variant="contained"
            onClick={() => saveRequesterApprovalNotification(true)}
          >
            Yes, email me
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(rejectReview)}
        onClose={() => {
          setRejectReview(null);
          setRejectComment("");
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Reject proposed change</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            The requester will be emailed that this change was rejected. You may include a comment explaining the decision.
          </Typography>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={3}
            label="Comment to requester (optional)"
            value={rejectComment}
            onChange={(event) => setRejectComment(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 2000 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => {
              setRejectReview(null);
              setRejectComment("");
            }}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={loading}
            onClick={() => decideChangeReview(rejectReview.requestId, "reject", rejectComment.trim())}
          >
            Confirm rejection
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={duplicateTripletMergeConfirmOpen}
        onClose={() => setDuplicateTripletMergeConfirmOpen(false)}
      >
        <DialogTitle>Confirm Duplicate USES Merge</DialogTitle>
        <DialogContent>
          <Typography component="div" sx={{ mb: 2, color: "text.primary" }}>
            The duplicate USES ties for the selected rows will be merged together.
          </Typography>
          <Typography component="div" sx={{ color: "text.primary" }}>
            Selected rows: {selectedDuplicateTripletRows.length}
          </Typography>
          <Typography component="div" sx={{ mt: 2, color: "text.primary" }}>
            Lists will be combined and deduplicated. If any non-list property has conflicting non-null values, the merge will stop and report the property, values, and USES ties that cannot be merged.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDuplicateTripletMergeConfirmOpen(false)}>Cancel</Button>
          <Button
            color="success"
            variant="contained"
            onClick={mergeSelectedDuplicateTriplets}
          >
            MERGE
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={passwordConfirmOpen} onClose={closePasswordConfirmDialog}>
        <DialogTitle>Confirm Password Change</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            Are you sure you want to change this user&apos;s password?
          </Typography>
          <Typography>
            <strong>User:</strong> {passwordConfirmTarget?.username || passwordConfirmTarget?.userid}
          </Typography>
          <Typography>
            <strong>Email:</strong> {passwordConfirmTarget?.email || "NA"}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={closePasswordConfirmDialog}>Cancel</Button>
          <Button
            color="success"
            variant="contained"
            onClick={submitAdminPasswordChange}
          >
            Confirm Password Change
          </Button>
        </DialogActions>
      </Dialog>

      <Modal open={open} onClose={closeAmbiguousTiesModal}>
        <Box sx={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          bgcolor: "background.paper",
          borderRadius: 2,
          boxShadow: 24,
          p: 4,
          textAlign: "center",
          minWidth: 300,
        }}>
          {tableData.length === 0 ? (
            <Box textAlign="center">
              <Typography variant="h6" mb={2}>
                There are no ambiguous parents. Press submit to continue moving the USES tie.
              </Typography>
              <Box display="flex" justifyContent="center" gap={2}>
                <Button variant="contained" color="success" onClick={submitAdminAction}>
                  Submit
                </Button>
                <Button variant="outlined" color="secondary" onClick={postponeAmbiguousTieUpdate}>
                  Wait for later
                </Button>
              </Box>
            </Box>)
            : (<Box>
              <Typography variant="h6" mb={2}>
                This node has multiple uses ties from dataset {datasetID}.  There are {tableData.length} USES ties to children with ambiguous parents.
                For each USES tie please select whether the appropriate parent is the from node or to node
              </Typography>
              <TableContainer component={Paper} sx={{ maxHeight: 300, overflowY: 'auto' }}>
                <Table size="small" stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell>CMID</TableCell>
                      <TableCell>Key</TableCell>
                      <TableCell>Parent Node</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {tableData.map((row, idx) => (
                      <TableRow key={idx}>
                        <TableCell>{row.CMID}</TableCell>
                        <TableCell>{row.Key}</TableCell>
                        <TableCell>
                          <Select
                            value={tableDropdownValues[idx] || "From"}
                            onChange={(e) => updateAmbiguousTieParentChoice(idx, e.target.value)}
                            size="small"
                          >
                            <MenuItem value="From">From</MenuItem>
                            <MenuItem value="To">To</MenuItem>
                          </Select>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
              <Box display="flex" justifyContent="center" mt={2} gap={2}>
                <Button variant="contained" color="success" onClick={submitAmbiguousTieResolutions}>
                  Submit
                </Button>
                <Button variant="outlined" color="secondary" onClick={closeAmbiguousTiesModal}>
                  Cancel
                </Button>
              </Box>
            </Box>
            )}
        </Box>
      </Modal>
      <CardContent>
        <FooterLinks />
      </CardContent>

    </div>
  );
};

export default Admin;
