export function validateManagementPin(pin: string, configuredPin: string | undefined): void {
  const expected = configuredPin?.trim();
  if (!expected) throw new Error("Management access is not configured");
  if (pin.trim() !== expected) throw new Error("Invalid Management PIN");
}

export function isMenuPhotoPath(path: string): boolean {
  return path.length > 0 && path.length <= 500 &&
    !path.includes("..") && !path.startsWith("/") &&
    /^[a-zA-Z0-9._/-]+$/.test(path);
}