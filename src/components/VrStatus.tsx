import { useEffect, useState } from "react";
import { askToConnect, canConnectHere } from "../vrConnect";
import { readVrDevice, VR_DEVICE_EVENT, type VrDevice } from "../vrDevice";
import { Battery, DeviceImage } from "./ConnectVR";

/*
 * The headset, at the top of the player: connected → its battery, image and name (information only,
 * not clickable); none → "Connect a headset", which opens the Connect VR card to pair one.
 * Follows pairing anywhere on the page (VR_DEVICE_EVENT) and in other tabs (storage).
 */
export function VrStatus({ programId }: { programId: string }) {
  const [device, setDevice] = useState<VrDevice | null>(readVrDevice);
  useEffect(() => {
    const sync = () => setDevice(readVrDevice());
    window.addEventListener(VR_DEVICE_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(VR_DEVICE_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const canOpen = canConnectHere();
  const open = () => canOpen && askToConnect(programId);

  if (!device) {
    return canOpen ? (
      <button type="button" className="vr-status is-off" onClick={open}>
        <DeviceImage kind="quest" className="vr-status-img" sizes="40px" />
        Connect a headset
      </button>
    ) : null;
  }
  return (
    // connected: information only, not a button
    <div className="vr-status is-info" title={`${device.name} · ${device.model}`}>
      {/* battery first, a divider, then the headset and its name */}
      <Battery level={device.battery} charging={device.charging} />
      <DeviceImage kind={device.kind} className="vr-status-img" sizes="40px" />
      <span className="vr-status-id">
        <strong>{device.name}</strong>
        <small>Connected</small>
      </span>
    </div>
  );
}
