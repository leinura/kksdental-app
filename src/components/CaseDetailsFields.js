import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, StyleSheet, Alert, ActivityIndicator } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import * as DocumentPicker from "expo-document-picker";
import ToothChart from "./ToothChart";
import ChildToothChart from "./ChildToothChart";
import { Field, PillSelect } from "./FormControls";
import { colors, spacing, radius } from "../theme/colors";
import {
  MAX_SCANNER_BYTES,
  SCANNER_EXTENSIONS,
  isAllowedScannerName,
  formatFileSize,
  resolveFileSize,
} from "../utils/scannerUpload";

// Controlled component - all state lives in the parent screen, this just
// renders the fields and reports changes back up. Keeping it controlled
// (rather than owning its own state) means Registration and Billing can
// both reset/prefill it however they need.
//
// A selected Service Type has two INDEPENDENT configurations (set up in
// Catalog > Services):
//
//   QUANTITY SOURCE - decides what drives quantity, and which selector
//   shows on the form:
//     - usesArch: Upper/Lower checkboxes, quantity = how many are checked.
//     - usesFdiNumbering (default): the FDI Tooth Chart, quantity = how
//       many teeth are selected.
//     - neither: flat one-off item, quantity defaults to 1 (manual only).
//
//   PRICING PATH - decides how the price itself is calculated:
//     1. Legacy - single global Warranty list, original two-level system.
//     2. Sub-Type + that Service Type's own scoped Warranty list (or none).
//     3. Steps - pick one or more priced Steps; a Step's own perArch flag
//        decides whether its price multiplies by the arch count.
//     4. Tiered - base price for the first unit + increment per additional
//        unit (e.g. Removable Partial Denture).
//
//   ADD-ONS layer on top of whichever path above computed the base total,
//   each one multiplied by quantity, independent of pricing path.
export default function CaseDetailsFields({
  services,
  warranties,
  toothShades,
  priceList,
  serviceId,
  setServiceId,
  serviceTypeId,
  setServiceTypeId,
  warrantyId,
  setWarrantyId,
  serviceSubtypeId,
  setServiceSubtypeId,
  serviceTypeWarrantyId,
  setServiceTypeWarrantyId,
  stepIds,
  setStepIds,
  addonIds,
  setAddonIds,
  toothShadeId,
  setToothShadeId,
  toothNumbers,
  setToothNumbers,
  quantityOverride,
  setQuantityOverride,
  archUpper,
  setArchUpper,
  archLower,
  setArchLower,
  photos,
  setPhotos,
  scannerFile, // optional { uri, name, size } - the Scanner Data section only shows when setScannerFile is passed
  setScannerFile,
  comment,
  setComment,
  customRequestNote,
  setCustomRequestNote,
}) {
  const selectedService = services.find((s) => s.id === serviceId);
  const serviceTypes = selectedService ? selectedService.serviceTypes : [];
  const selectedServiceType = serviceTypes.find((t) => t.id === serviceTypeId);
  const [processingPhoto, setProcessingPhoto] = useState(false);
  const [pickingScanner, setPickingScanner] = useState(false);

  const usesArch = !!selectedServiceType?.usesArch;
  const usesFdiNumbering = !usesArch && !!selectedServiceType?.usesFdiNumbering;
  const allowsChildrenTeeth = usesFdiNumbering && !!selectedServiceType?.allowsChildrenTeeth;
  // Which tooth chart(s) show - only relevant when allowsChildrenTeeth is
  // true. Both can be on at once for mixed dentition (a child with some
  // baby teeth and some permanent teeth erupting simultaneously); a
  // Service Type that doesn't allow children's teeth just always shows
  // the adult chart, same as before this feature existed.
  const [showAdultChart, setShowAdultChart] = useState(true);
  const [showChildChart, setShowChildChart] = useState(false);

  // Quantity source
  let quantity;
  if (usesArch) {
    quantity = (archUpper ? 1 : 0) + (archLower ? 1 : 0);
  } else if (usesFdiNumbering) {
    quantity = quantityOverride ?? (toothNumbers.length || 1);
  } else {
    quantity = quantityOverride ?? 1;
  }

  const usesSteps = !!selectedServiceType?.usesSteps;
  const usesTieredPricing = !usesSteps && !!selectedServiceType?.usesTieredPricing;
  const hasSubtypes = !usesSteps && !usesTieredPricing && (selectedServiceType?.subtypes?.length || 0) > 0;
  const isLegacy = !usesSteps && !usesTieredPricing && !hasSubtypes;

  // Legacy path only: Warranty only matters for these specific Crown service
  // types - everything else skips the warranty question and is priced under
  // the admin-configured "No Warranties" entry automatically. Kept exactly
  // as before for any Service Type not migrated to Sub-Types/Steps/Tiered.
  const WARRANTY_ELIGIBLE_TYPES = ["zirconia", "pfm", "esthetic zirconia"];
  const needsWarrantyChoice =
    isLegacy &&
    selectedService?.name?.trim().toLowerCase() === "crown" &&
    WARRANTY_ELIGIBLE_TYPES.includes(selectedServiceType?.name?.trim().toLowerCase() || "");
  const noWarrantyEntry = warranties.find((w) => w.label?.trim().toLowerCase() === "no warranties");

  useEffect(() => {
    if (isLegacy && !needsWarrantyChoice && noWarrantyEntry && warrantyId !== noWarrantyEntry.id) {
      setWarrantyId(noWarrantyEntry.id);
    }
  }, [isLegacy, needsWarrantyChoice, noWarrantyEntry?.id]);

  // Reset the OTHER paths' selections whenever the Service Type changes, so
  // a leftover Sub-Type/Step/Add-on/Arch selection from a previous pick
  // never lingers.
  useEffect(() => {
    setServiceSubtypeId(null);
    setServiceTypeWarrantyId(null);
    setStepIds([]);
    setAddonIds([]);
    setArchUpper(false);
    setArchLower(false);
    setShowAdultChart(true);
    setShowChildChart(false);
  }, [serviceTypeId]);

  // Also clear the warranty choice whenever the Sub-Type changes - each
  // Sub-Type can have prices for a different subset of the Service Type's
  // warranty options (e.g. ALL CERAMIC offers 5/10/15 Years, but Inlay only
  // has a price configured for 5 Years), so a warranty valid for the
  // previous Sub-Type may not even be selectable for the new one.
  useEffect(() => {
    setServiceTypeWarrantyId(null);
  }, [serviceSubtypeId]);

  const selectedSubtype = selectedServiceType?.subtypes?.find((s) => s.id === serviceSubtypeId);
  // Only offer warranties that actually have a price entry for THIS
  // Sub-Type, not every warranty the Service Type happens to define.
  const typeWarrantyOptions = selectedSubtype
    ? (selectedServiceType?.typeWarranties || []).filter((w) =>
        (selectedSubtype.priceEntries || []).some((e) => e.serviceTypeWarrantyId === w.id)
      )
    : [];
  const needsTypeWarrantyChoice = hasSubtypes && !!selectedSubtype && typeWarrantyOptions.length > 0;

  // --- Price calculation, one branch per pricing path ---
  let unitPrice = null;
  let totalPrice = null;

  if (usesSteps) {
    const selectedSteps = (selectedServiceType.steps || []).filter((s) => stepIds.includes(s.id));
    if (selectedSteps.length > 0) {
      totalPrice = selectedSteps.reduce(
        (sum, s) => sum + (s.perArch ? Number(s.price) * quantity : Number(s.price)),
        0
      );
      unitPrice = totalPrice;
    }
  } else if (usesTieredPricing) {
    if (selectedServiceType.tieredBasePrice != null && selectedServiceType.tieredIncrementPrice != null && quantity > 0) {
      const base = Number(selectedServiceType.tieredBasePrice);
      const increment = Number(selectedServiceType.tieredIncrementPrice);
      const includedUnits = selectedServiceType.tieredIncludedUnits ?? 1;
      if (usesFdiNumbering && toothNumbers.length > 0) {
        // Base price applies once PER ARCH with any teeth selected, not
        // once per order overall - see priceLookup.js for the matching
        // backend logic and the full explanation.
        const upperCount = toothNumbers.filter((t) => ["1", "2", "5", "6"].includes(t.charAt(0))).length;
        const lowerCount = toothNumbers.filter((t) => ["3", "4", "7", "8"].includes(t.charAt(0))).length;
        totalPrice = 0;
        if (upperCount > 0) totalPrice += base + Math.max(0, upperCount - includedUnits) * increment;
        if (lowerCount > 0) totalPrice += base + Math.max(0, lowerCount - includedUnits) * increment;
      } else {
        totalPrice = base + Math.max(0, quantity - includedUnits) * increment;
      }
      unitPrice = totalPrice;
    }
  } else if (hasSubtypes) {
    if (selectedSubtype) {
      const entry = (selectedSubtype.priceEntries || []).find(
        (e) => (e.serviceTypeWarrantyId || null) === (serviceTypeWarrantyId || null)
      );
      if (entry) {
        unitPrice = Number(entry.price);
        totalPrice = unitPrice * quantity;
      }
    }
  } else {
    const matchedPrice = priceList.find(
      (p) => p.serviceId === serviceId && p.serviceTypeId === serviceTypeId && p.warrantyId === warrantyId
    );
    if (matchedPrice) {
      unitPrice = Number(matchedPrice.price);
      totalPrice = unitPrice * quantity;
    }
  }

  // Add-ons, layered on top - only once a base price exists.
  const selectedAddons = (selectedServiceType?.addons || []).filter((a) => addonIds.includes(a.id));
  if (totalPrice != null && selectedAddons.length > 0) {
    totalPrice += selectedAddons.reduce((sum, a) => sum + Number(a.price) * quantity, 0);
  }

  async function addPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission needed", "Allow photo library access to add patient photos.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
    });
    if (result.canceled || !result.assets?.[0]) return;

    setProcessingPhoto(true);
    try {
      // Modern phones (especially iPhones) shoot at 12MP+ - a photo can stay
      // several MB even after JPEG quality compression, since quality and
      // resolution are separate things. Resizing to a sensible max width
      // fixes file size regardless of the clinic's phone, without requiring
      // them to do anything manually.
      const manipulated = await ImageManipulator.manipulateAsync(
        result.assets[0].uri,
        [{ resize: { width: 1280 } }],
        { compress: 0.6, format: ImageManipulator.SaveFormat.JPEG, base64: true }
      );
      setPhotos([...photos, { uri: manipulated.uri, base64: manipulated.base64 }]);
    } catch (err) {
      Alert.alert("Couldn't process photo", "Please try again.");
    } finally {
      setProcessingPhoto(false);
    }
  }

  function removePhoto(index) {
    setPhotos(photos.filter((_, i) => i !== index));
  }

  // Scanner Data: STL or a compressed archive. Only checked and remembered
  // here - the actual upload happens when the clinic submits the order.
  async function pickScannerFile() {
    setPickingScanner(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const asset = result.assets[0];
      if (!isAllowedScannerName(asset.name)) {
        Alert.alert(
          "Unsupported file",
          `Please choose an STL file or a compressed archive (${SCANNER_EXTENSIONS.join(", ")}).`
        );
        return;
      }

      const size = await resolveFileSize(asset);
      if (!size) {
        Alert.alert("Couldn't read this file", "Please try another file.");
        return;
      }
      if (size > MAX_SCANNER_BYTES) {
        Alert.alert(
          "File too large",
          `The maximum size is ${Math.floor(MAX_SCANNER_BYTES / (1024 * 1024))} MB. Please compress the file and try again.`
        );
        return;
      }

      setScannerFile({ uri: asset.uri, name: asset.name, size });
    } catch (err) {
      Alert.alert("Couldn't open file", "Please try again.");
    } finally {
      setPickingScanner(false);
    }
  }

  function toggleStep(stepId) {
    if (stepIds.includes(stepId)) {
      setStepIds(stepIds.filter((id) => id !== stepId));
    } else {
      setStepIds([...stepIds, stepId]);
    }
  }

  function toggleAddon(addonId) {
    if (addonIds.includes(addonId)) {
      setAddonIds(addonIds.filter((id) => id !== addonId));
    } else {
      setAddonIds([...addonIds, addonId]);
    }
  }

  const [isCustomRequest, setIsCustomRequest] = useState(false);

  function toggleCustomRequest() {
    const next = !isCustomRequest;
    setIsCustomRequest(next);
    if (next) {
      // Switching TO a custom/phone request - clear any catalog picks so
      // nothing stale gets silently submitted alongside the note.
      setServiceId(null);
      setServiceTypeId(null);
      setToothShadeId(null);
      setToothNumbers([]);
      setQuantityOverride(null);
    } else {
      // Switching BACK to the normal catalog flow - clear the note.
      setCustomRequestNote("");
    }
  }

  return (
    <View>
      <TouchableOpacity style={styles.toggleRow} onPress={toggleCustomRequest}>
        <Text style={styles.toggleCheckbox}>{isCustomRequest ? "☑" : "☐"}</Text>
        <Text style={styles.toggleLabel}>
          This isn't one of our listed services - I'll describe what I need and you can call me
        </Text>
      </TouchableOpacity>

      {isCustomRequest ? (
        <Field label="Describe what you need (On Demand Services)">
          <TextInput
            style={[styles.input, styles.commentInput]}
            value={customRequestNote}
            onChangeText={setCustomRequestNote}
            placeholder="Describe what you need - we'll call you to discuss pricing and details."
            placeholderTextColor={colors.textMuted}
            multiline
          />
          <Text style={styles.helperNote}>No price shown here - we'll confirm pricing with you by phone.</Text>
        </Field>
      ) : (
        <>
      <Field label="Services">
        <PillSelect
          options={services.map((s) => ({ label: s.name, value: s.id }))}
          value={serviceId}
          onSelect={(id) => {
            setServiceId(id);
            setServiceTypeId(null);
          }}
        />
      </Field>

      {selectedService && (
        <Field label="Service Type">
          <PillSelect
            options={serviceTypes.map((t) => ({ label: t.name, value: t.id }))}
            value={serviceTypeId}
            onSelect={setServiceTypeId}
          />
        </Field>
      )}

      {selectedServiceType?.description ? (
        <View style={styles.noteBox}>
          <Text style={styles.noteText}>ℹ️ {selectedServiceType.description}</Text>
        </View>
      ) : null}

      {hasSubtypes && (
        <Field label="Sub-Type *">
          <PillSelect
            options={selectedServiceType.subtypes.map((s) => ({ label: s.name, value: s.id }))}
            value={serviceSubtypeId}
            onSelect={setServiceSubtypeId}
          />
        </Field>
      )}

      {needsTypeWarrantyChoice && (
        <Field label="Warranty">
          <PillSelect
            options={typeWarrantyOptions.map((w) => ({ label: w.label, value: w.id }))}
            value={serviceTypeWarrantyId}
            onSelect={setServiceTypeWarrantyId}
          />
        </Field>
      )}

      {needsWarrantyChoice && (
        <Field label="Warranty">
          <PillSelect
            options={warranties.map((w) => ({ label: w.label, value: w.id }))}
            value={warrantyId}
            onSelect={setWarrantyId}
          />
        </Field>
      )}

      {usesArch && (
        <Field label="Arch *">
          <TouchableOpacity style={styles.archRow} onPress={() => setArchUpper(!archUpper)}>
            <Text style={styles.archCheckbox}>{archUpper ? "☑" : "☐"}</Text>
            <Text style={styles.archLabel}>Upper Arch</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.archRow} onPress={() => setArchLower(!archLower)}>
            <Text style={styles.archCheckbox}>{archLower ? "☑" : "☐"}</Text>
            <Text style={styles.archLabel}>Lower Arch</Text>
          </TouchableOpacity>
        </Field>
      )}

      {usesSteps && (
        <Field label="Steps *">
          {(selectedServiceType.steps || []).length === 0 ? (
            <Text style={styles.emptyStepsText}>No steps configured for this service type yet.</Text>
          ) : (
            selectedServiceType.steps.map((step) => {
              const isSelected = stepIds.includes(step.id);
              const displayPrice = step.perArch ? Number(step.price) * Math.max(quantity, 1) : Number(step.price);
              return (
                <TouchableOpacity
                  key={step.id}
                  style={[styles.stepRow, isSelected && styles.stepRowSelected]}
                  onPress={() => toggleStep(step.id)}
                >
                  <Text style={styles.stepCheckbox}>{isSelected ? "☑" : "☐"}</Text>
                  <Text style={styles.stepName}>
                    {step.name}
                    {step.perArch ? " (per arch)" : ""}
                  </Text>
                  <Text style={styles.stepPrice}>₹{displayPrice.toFixed(2)}</Text>
                </TouchableOpacity>
              );
            })
          )}
        </Field>
      )}

      <Field label="Tooth Shade">
        <PillSelect
          options={toothShades.map((s) => ({ label: s.code, value: s.id }))}
          value={toothShadeId}
          onSelect={setToothShadeId}
        />
      </Field>

      {allowsChildrenTeeth && (
        <Field label="Patient Type">
          <TouchableOpacity style={styles.archRow} onPress={() => setShowAdultChart((v) => !v)}>
            <Text style={styles.archCheckbox}>{showAdultChart ? "☑" : "☐"}</Text>
            <Text style={styles.archLabel}>Adult (Permanent Teeth)</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.archRow} onPress={() => setShowChildChart((v) => !v)}>
            <Text style={styles.archCheckbox}>{showChildChart ? "☑" : "☐"}</Text>
            <Text style={styles.archLabel}>Children (Primary Teeth)</Text>
          </TouchableOpacity>
        </Field>
      )}

      {usesFdiNumbering && (!allowsChildrenTeeth || showAdultChart) && (
        <ToothChart selected={toothNumbers} onChange={setToothNumbers} />
      )}
      {usesFdiNumbering && allowsChildrenTeeth && showChildChart && (
        <ChildToothChart selected={toothNumbers} onChange={setToothNumbers} />
      )}

      {!usesArch && (
        <Field label="Quantity">
          <View style={styles.stepperRow}>
            <TouchableOpacity
              style={styles.stepperButton}
              onPress={() => setQuantityOverride(Math.max(1, quantity - 1))}
            >
              <Text style={styles.stepperButtonText}>−</Text>
            </TouchableOpacity>
            <TextInput
              style={styles.stepperInput}
              value={String(quantity)}
              onChangeText={(v) => setQuantityOverride(v ? Number(v) : null)}
              keyboardType="number-pad"
              textAlign="center"
            />
            <TouchableOpacity style={styles.stepperButton} onPress={() => setQuantityOverride(quantity + 1)}>
              <Text style={styles.stepperButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </Field>
      )}

      {(selectedServiceType?.addons?.length || 0) > 0 && (
        <Field label="Add-ons (optional)">
          {selectedServiceType.addons.map((addon) => {
            const isSelected = addonIds.includes(addon.id);
            return (
              <TouchableOpacity
                key={addon.id}
                style={[styles.stepRow, isSelected && styles.stepRowSelected]}
                onPress={() => toggleAddon(addon.id)}
              >
                <Text style={styles.stepCheckbox}>{isSelected ? "☑" : "☐"}</Text>
                <Text style={styles.stepName}>{addon.name}</Text>
                <Text style={styles.stepPrice}>+₹{Number(addon.price).toFixed(2)}</Text>
              </TouchableOpacity>
            );
          })}
        </Field>
      )}

      <Field label="Price">
        <View style={styles.priceBox}>
          <Text style={styles.priceText}>
            {totalPrice != null ? `₹${totalPrice.toFixed(2)}` : "Select the options above to see price"}
          </Text>
        </View>
      </Field>

        </>
      )}

      <Field label="Patient Photos (optional)">
        <View style={styles.photoRow}>
          {photos.map((photo, index) => (
            <View key={index} style={styles.photoThumbWrap}>
              <Image source={{ uri: photo.uri }} style={styles.photoThumb} />
              <TouchableOpacity style={styles.photoRemoveButton} onPress={() => removePhoto(index)}>
                <Text style={styles.photoRemoveText}>×</Text>
              </TouchableOpacity>
            </View>
          ))}
          <TouchableOpacity style={styles.addPhotoButton} onPress={addPhoto} disabled={processingPhoto}>
            {processingPhoto ? (
              <ActivityIndicator size="small" color={colors.textMuted} />
            ) : (
              <Text style={styles.addPhotoText}>+</Text>
            )}
          </TouchableOpacity>
        </View>
      </Field>

      {setScannerFile && (
        <Field label="Scanner Data (optional)">
          {scannerFile ? (
            <View style={styles.scannerCard}>
              <View style={styles.scannerInfo}>
                <Text style={styles.scannerName} numberOfLines={1}>
                  {scannerFile.name}
                </Text>
                <Text style={styles.scannerMeta}>{formatFileSize(scannerFile.size)}</Text>
              </View>
              <TouchableOpacity style={styles.scannerRemoveButton} onPress={() => setScannerFile(null)}>
                <Text style={styles.photoRemoveText}>×</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity style={styles.scannerButton} onPress={pickScannerFile} disabled={pickingScanner}>
              {pickingScanner ? (
                <ActivityIndicator size="small" color={colors.textMuted} />
              ) : (
                <Text style={styles.scannerButtonText}>+ Attach scanner file</Text>
              )}
            </TouchableOpacity>
          )}
          <Text style={styles.helperNote}>
            STL, or a zip / tar / compressed file, up to {Math.floor(MAX_SCANNER_BYTES / (1024 * 1024))} MB.
          </Text>
        </Field>
      )}

      <Field label="Comment (optional)">
        <TextInput
          style={[styles.input, styles.commentInput]}
          value={comment}
          onChangeText={setComment}
          placeholder="Any notes or special instructions for the lab..."
          placeholderTextColor={colors.textMuted}
          multiline
        />
      </Field>
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
  },
  commentInput: { minHeight: 80, textAlignVertical: "top" },
  priceBox: {
    backgroundColor: colors.offWhite,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    paddingVertical: 14,
  },
  priceText: { fontSize: 16, fontWeight: "700", color: colors.text },
  stepperRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  stepperButton: {
    width: 44,
    height: 44,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.offWhite,
  },
  stepperButtonText: { fontSize: 20, fontWeight: "700", color: colors.text },
  stepperInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingVertical: 12,
    fontSize: 16,
    fontWeight: "700",
    color: colors.text,
  },
  photoRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  photoThumbWrap: { position: "relative" },
  photoThumb: { width: 72, height: 72, borderRadius: radius.input, backgroundColor: colors.offWhite },
  photoRemoveButton: {
    position: "absolute",
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  photoRemoveText: { color: colors.white, fontSize: 14, fontWeight: "700", lineHeight: 16 },
  addPhotoButton: {
    width: 72,
    height: 72,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.offWhite,
  },
  addPhotoText: { fontSize: 28, color: colors.textMuted, fontWeight: "300" },
  scannerButton: {
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: "dashed",
    borderRadius: radius.input,
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.offWhite,
  },
  scannerButtonText: { fontSize: 14, color: colors.textMuted, fontWeight: "600" },
  scannerCard: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: colors.offWhite,
  },
  scannerInfo: { flex: 1, marginRight: spacing.sm },
  scannerName: { fontSize: 14, fontWeight: "600", color: colors.text },
  scannerMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  scannerRemoveButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyStepsText: { fontSize: 13, color: colors.textMuted, fontStyle: "italic" },
  noteBox: {
    backgroundColor: colors.lavenderSoft,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    marginBottom: spacing.md,
  },
  noteText: { fontSize: 12, color: colors.text, lineHeight: 17 },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginBottom: spacing.md,
    backgroundColor: colors.offWhite,
  },
  toggleCheckbox: { fontSize: 18, color: colors.text },
  toggleLabel: { flex: 1, fontSize: 13, color: colors.text, fontWeight: "600" },
  helperNote: { fontSize: 11, color: colors.textMuted, marginTop: 6, fontStyle: "italic" },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginBottom: spacing.sm,
    backgroundColor: colors.white,
  },
  stepRowSelected: { borderColor: colors.dark, backgroundColor: colors.offWhite },
  stepCheckbox: { fontSize: 18, color: colors.text },
  stepName: { flex: 1, fontSize: 14, color: colors.text },
  stepPrice: { fontSize: 14, fontWeight: "700", color: colors.text },
  archRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    marginBottom: spacing.sm,
    backgroundColor: colors.white,
  },
  archCheckbox: { fontSize: 18, color: colors.text },
  archLabel: { fontSize: 14, color: colors.text, fontWeight: "600" },
});