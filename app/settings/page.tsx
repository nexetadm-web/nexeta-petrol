"use client";

import React, { useState, useEffect } from "react";
import { 
  Settings, 
  Fuel, 
  Gauge, 
  PlusCircle, 
  Trash2, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw,
  Droplet,
  Pencil,
  Building2,
  Phone,
  MapPin,
  Printer
} from "lucide-react";
import { formatRs, formatLitres } from "@/lib/formatters";
import { Tank, Nozzle } from "@/lib/types";
import { getSavedRateLocal, formatLastUpdatedText } from "@/lib/store/rates";

export default function SettingsPage() {
  const [tanksList, setTanksList] = useState<any[]>([]);
  const [nozzlesList, setNozzlesList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Fuel Rates State (READ-ONLY - edit via Daily Rates page)
  const [petrolRate, setPetrolRate] = useState("290.50");
  const [dieselRate, setDieselRate] = useState("280.30");
  const [hioctaneRate, setHioctaneRate] = useState("300.00");
  const [lastRateUpdated, setLastRateUpdated] = useState("");

  // Station Profile State (Dynamic Header)
  const [stationName, setStationName] = useState("Nexeta Petrol");
  const [stationPhone, setStationPhone] = useState("0300-1234567");
  const [stationAddress, setStationAddress] = useState("GT Road, Lahore, Pakistan");
  const [stationCity, setStationCity] = useState("Lahore");
  const [savingStation, setSavingStation] = useState(false);

  // Low Stock Alert Threshold State
  const [lowStockThreshold, setLowStockThreshold] = useState("20");
  const [savingThreshold, setSavingThreshold] = useState(false);

  // Thermal Receipt Paper Size State (58mm default | 80mm)
  const [thermalPaperSize, setThermalPaperSize] = useState<"58mm" | "80mm">("58mm");
  const [savingPaperSize, setSavingPaperSize] = useState(false);

  // Add Tank State
  const [tankName, setTankName] = useState("");
  const [fuelType, setFuelType] = useState<"Petrol" | "Diesel" | "HiOctane">("Petrol");
  const [capacity, setCapacity] = useState("25000");
  const [initialStock, setInitialStock] = useState("10000");
  const [addingTank, setAddingTank] = useState(false);

  // Edit Tank State
  const [showEditTankModal, setShowEditTankModal] = useState(false);
  const [editTankId, setEditTankId] = useState<number | null>(null);
  const [editTankName, setEditTankName] = useState("");
  const [editTankFuelType, setEditTankFuelType] = useState<"Petrol" | "Diesel" | "HiOctane">("Petrol");
  const [editTankCapacity, setEditTankCapacity] = useState("25000");

  // Add Nozzle State
  const [nozzleName, setNozzleName] = useState("");
  const [selectedTankId, setSelectedTankId] = useState("");
  const [addingNozzle, setAddingNozzle] = useState(false);

  // Edit Nozzle State
  const [showEditNozzleModal, setShowEditNozzleModal] = useState(false);
  const [editNozzleId, setEditNozzleId] = useState<number | null>(null);
  const [editNozzleName, setEditNozzleName] = useState("");
  const [editNozzleTankId, setEditNozzleTankId] = useState("");

  const fetchData = async () => {
    try {
      setLoading(true);
      const [resTanks, resNozzles, resSettings, resPump, resRates] = await Promise.all([
        fetch("/api/tanks"),
        fetch("/api/nozzles"),
        fetch("/api/settings"),
        fetch("/api/pumps/1"),
        fetch("/api/rates").catch(() => null),
      ]);

      const dataTanks = await resTanks.json();
      const dataNozzles = await resNozzles.json();
      const dataSettings = await resSettings.json();

      if (resRates && resRates.ok) {
        try {
          const dataRates = await resRates.json();
          if (dataRates.rate) {
            if (dataRates.rate.petrol_rate) setPetrolRate(dataRates.rate.petrol_rate.toString());
            if (dataRates.rate.diesel_rate) setDieselRate(dataRates.rate.diesel_rate.toString());
            if (dataRates.rate.hioctane_rate) setHioctaneRate(dataRates.rate.hioctane_rate.toString());
            if (dataRates.rate.updated_at || dataRates.rate.date) {
              setLastRateUpdated(formatLastUpdatedText(dataRates.rate.updated_at || dataRates.rate.date));
            }
          }
        } catch {}
      } else {
        const local = getSavedRateLocal();
        if (local) {
          setPetrolRate(local.petrol_rate.toString());
          setDieselRate(local.diesel_rate.toString());
          setHioctaneRate(local.hioctane_rate.toString());
          setLastRateUpdated(formatLastUpdatedText(local.updated_at || local.date));
        }
      }

      if (resPump.ok) {
        const dataPump = await resPump.json();
        if (dataPump.pump) {
          setStationName(dataPump.pump.name || dataPump.pump.pump_name || "Nexeta Petrol");
          setStationPhone(dataPump.pump.phone || "0300-1234567");
          setStationAddress(dataPump.pump.address || `${dataPump.pump.city}, Pakistan`);
          setStationCity(dataPump.pump.city || "Lahore");
        }
      }

      if (dataSettings.settings?.low_stock_threshold) {
        setLowStockThreshold(dataSettings.settings.low_stock_threshold.toString());
      }
      if (dataSettings.settings?.thermal_paper_size === "80mm") {
        setThermalPaperSize("80mm");
      } else {
        setThermalPaperSize("58mm");
      }

      if (dataTanks.tanks) {
        setTanksList(dataTanks.tanks);
        if (dataTanks.tanks.length > 0 && !selectedTankId) {
          setSelectedTankId(dataTanks.tanks[0].id.toString());
        }
      }
      if (dataNozzles.nozzles) {
        setNozzlesList(dataNozzles.nozzles);
        setNozzleName(`Nozzle ${dataNozzles.nozzles.length + 1}`);
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Failed to load tanks and nozzles");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveStation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingStation(true);
      const res = await fetch("/api/pumps/1", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pump_name: stationName,
          phone: stationPhone,
          address: stationAddress,
          city: stationCity,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update station");
      setSuccessMsg(`Ù¾Ù…Ù¾ Ú©Ø§ Ù†Ø§Ù… "${stationName}" Ø§ÙˆØ± ØªÙØµÛŒÙ„Ø§Øª Ú©Ø§Ù…ÛŒØ§Ø¨ÛŒ Ø³Û’ Ù…Ø­ÙÙˆØ¸ ÛÙˆ Ú¯Ø¦ÛŒÚº! Ø§Ø¨ ØªÙ…Ø§Ù… PDF Ø§ÙˆØ± Ø±Ù¾ÙˆØ±Ù¹Ø³ Ù…ÛŒÚº ÛŒÛÛŒ Ù†Ø§Ù… Ø¸Ø§ÛØ± ÛÙˆ Ú¯Ø§Û”`);
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || "Error saving station profile");
    } finally {
      setSavingStation(false);
    }
  };

  const handleSaveThreshold = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(lowStockThreshold);
    if (isNaN(val) || val < 1 || val > 90) {
      alert("Ø¨Ø±Ø§Û Ú©Ø±Ù… 1% Ø³Û’ 90% Ú©Û’ Ø¯Ø±Ù…ÛŒØ§Ù† Ø§Ù„Ø±Ù¹ ÙˆÛŒÙ„ÛŒÙˆ Ø¯Ø±Ø¬ Ú©Ø±ÛŒÚº");
      return;
    }
    try {
      setSavingThreshold(true);
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "low_stock_threshold", value: val }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update setting");
      setSuccessMsg(`Ú©Ù… Ø§Ø³Ù¹Ø§Ú© Ø§Ù„Ø±Ù¹ Ú©ÛŒ Ø­Ø¯ Ú©Ø§Ù…ÛŒØ§Ø¨ÛŒ Ø³Û’ ${val}% Ù¾Ø± Ù…Ù‚Ø±Ø± Ú©Ø± Ø¯ÛŒ Ú¯Ø¦ÛŒ!`);
      setTimeout(() => setSuccessMsg(""), 5000);
    } catch (err: any) {
      setErrorMsg(err.message || "Error saving setting");
    } finally {
      setSavingThreshold(false);
    }
  };

  const handleSavePaperSize = async (size: "58mm" | "80mm") => {
    setThermalPaperSize(size);
    try {
      setSavingPaperSize(true);
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "thermal_paper_size", value: size }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update paper size");
      setSuccessMsg(`تھرمل پرنٹر پیپر سائز ${size} پر محفوظ ہو گیا! (Thermal paper size saved: ${size})`);
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Error saving thermal paper size");
    } finally {
      setSavingPaperSize(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle Add Tank
  const handleAddTank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tankName) return;

    try {
      setAddingTank(true);
      setErrorMsg("");

      const res = await fetch("/api/tanks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: tankName,
          fuel_type: fuelType,
          capacity: parseFloat(capacity) || 25000,
          current_stock: parseFloat(initialStock) || 0,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create tank");

      setTankName("");
      fetchData();
      setSuccessMsg("Ù†ÛŒØ§ Ù¹ÛŒÙ†Ú© Ú©Ø§Ù…ÛŒØ§Ø¨ÛŒ Ø³Û’ Ø´Ø§Ù…Ù„ ÛÙˆ Ú¯ÛŒØ§!");
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Error adding tank");
    } finally {
      setAddingTank(false);
    }
  };

  // Handle Delete Tank
  const handleDeleteTank = async (id: number) => {
    if (!confirm("Ú©ÛŒØ§ Ø¢Ù¾ ÙˆØ§Ù‚Ø¹ÛŒ Ø§Ø³ Ù¹ÛŒÙ†Ú© Ú©Ùˆ ÚˆÛŒÙ„ÛŒÙ¹ Ú©Ø±Ù†Ø§ Ú†Ø§ÛØªÛ’ ÛÛŒÚºØŸ Ø§Ø³ Ø³Û’ Ù…Ù†Ø³Ù„Ú© Ù†ÙˆØ²Ù„Ø² Ø¨Ú¾ÛŒ ÚˆÛŒÙ„ÛŒÙ¹ ÛÙˆ Ø¬Ø§Ø¦ÛŒÚº Ú¯ÛŒÛ”")) return;

    try {
      const res = await fetch(`/api/tanks?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete tank");

      fetchData();
      setSuccessMsg("Ù¹ÛŒÙ†Ú© ÚˆÛŒÙ„ÛŒÙ¹ ÛÙˆ Ú¯ÛŒØ§");
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || "Error deleting tank");
    }
  };

  // Handle Add Nozzle (4 to 20 dynamic support)
  const handleAddNozzle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (nozzlesList.length >= 20) {
      setErrorMsg("Ø²ÛŒØ§Ø¯Û Ø³Û’ Ø²ÛŒØ§Ø¯Û 20 Ù†ÙˆØ²Ù„Ø² Ú©ÛŒ Ø§Ø¬Ø§Ø²Øª ÛÛ’ (Maximum 20 nozzles limit reached)");
      return;
    }

    try {
      setAddingNozzle(true);
      setErrorMsg("");

      const res = await fetch("/api/nozzles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: nozzleName || `Nozzle ${nozzlesList.length + 1}`,
          tank_id: selectedTankId,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add nozzle");

      fetchData();
      setSuccessMsg("Ù†Ø¦ÛŒ Ù†ÙˆØ²Ù„ Ú©Ø§Ù…ÛŒØ§Ø¨ÛŒ Ø³Û’ Ø´Ø§Ù…Ù„ ÛÙˆ Ú¯Ø¦ÛŒ!");
      setTimeout(() => setSuccessMsg(""), 4000);
    } catch (err: any) {
      setErrorMsg(err.message || "Error adding nozzle");
    } finally {
      setAddingNozzle(false);
    }
  };

  // Handle Delete Nozzle
  const handleDeleteNozzle = async (id: number) => {
    if (nozzlesList.length <= 4) {
      setErrorMsg("Ú©Ù… Ø§Ø² Ú©Ù… 4 Ù†ÙˆØ²Ù„Ø² Ù„Ø§Ø²Ù…ÛŒ ÛÛŒÚº (Minimum 4 nozzles required)");
      return;
    }

    if (!confirm("Ú©ÛŒØ§ Ø¢Ù¾ ÙˆØ§Ù‚Ø¹ÛŒ Ø§Ø³ Ù†ÙˆØ²Ù„ Ú©Ùˆ Ø­Ø°Ù Ú©Ø±Ù†Ø§ Ú†Ø§ÛØªÛ’ ÛÛŒÚºØŸ")) return;

    try {
      const res = await fetch(`/api/nozzles?id=${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete nozzle");

      fetchData();
      setSuccessMsg("Ù†ÙˆØ²Ù„ ÚˆÛŒÙ„ÛŒÙ¹ ÛÙˆ Ú¯Ø¦ÛŒ");
      setTimeout(() => setSuccessMsg(""), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || "Error deleting nozzle");
    }
  };

  // Open Edit Tank Modal
  const openEditTank = (tank: any) => {
    setEditTankId(tank.id);
    setEditTankName(tank.name);
    setEditTankFuelType(tank.fuel_type);
    setEditTankCapacity(tank.capacity?.toString() || "25000");
    setShowEditTankModal(true);
  };

  // Update Tank
  const handleUpdateTank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTankId || !editTankName) return;

    try {
      setErrorMsg("");
      const res = await fetch("/api/tanks", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editTankId,
          name: editTankName,
          fuel_type: editTankFuelType,
          capacity: parseFloat(editTankCapacity) || 25000,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update tank");

      setShowEditTankModal(false);
      setSuccessMsg("Ù¹ÛŒÙ†Ú© Ú©Ø§Ù…ÛŒØ§Ø¨ÛŒ Ø³Û’ Ø§Ù¾ ÚˆÛŒÙ¹ ÛÙˆ Ú¯ÛŒØ§!");
      setTimeout(() => setSuccessMsg(""), 4000);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || "Error updating tank");
    }
  };

  // Open Edit Nozzle Modal
  const openEditNozzle = (nozzle: any) => {
    setEditNozzleId(nozzle.id);
    setEditNozzleName(nozzle.name);
    setEditNozzleTankId(nozzle.tank_id?.toString() || (tanksList[0]?.id?.toString() || ""));
    setShowEditNozzleModal(true);
  };

  // Update Nozzle
  const handleUpdateNozzle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editNozzleId || !editNozzleName || !editNozzleTankId) return;

    try {
      setErrorMsg("");
      const res = await fetch("/api/nozzles", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editNozzleId,
          name: editNozzleName,
          tank_id: parseInt(editNozzleTankId),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update nozzle");

      setShowEditNozzleModal(false);
      setSuccessMsg("Ù†ÙˆØ²Ù„ Ú©Ø§Ù…ÛŒØ§Ø¨ÛŒ Ø³Û’ Ø§Ù¾ ÚˆÛŒÙ¹ ÛÙˆ Ú¯Ø¦ÛŒ!");
      setTimeout(() => setSuccessMsg(""), 4000);
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || "Error updating nozzle");
    }
  };

  return (
    <div className="space-y-6 pb-16">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 flex items-center gap-2">
          <span className="p-2 rounded-2xl bg-indigo-100 text-indigo-700">
            <Settings className="w-6 h-6" />
          </span>
          <span>Ù¹ÛŒÙ†Ú© Ø§ÙˆØ± Ù†ÙˆØ²Ù„ Ø³ÛŒÙ¹Ù†Ú¯Ø²</span>
          <span className="text-slate-400 font-normal text-xl sm:text-2xl">| Dynamic Nozzles & Tanks</span>
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
          4 Ø³Û’ 20 Ù†ÙˆØ²Ù„Ø² Ú©ÛŒ Ù…ØªØ­Ø±Ú© (Dynamic) Ú©Ù†ÙÛŒÚ¯Ø±ÛŒØ´Ù† Ø§ÙˆØ± Ø§Ù†ÚˆØ±Ú¯Ø±Ø§Ø¤Ù†Úˆ Ø§Ø³Ù¹ÙˆØ±ÛŒØ¬ Ù¹ÛŒÙ†Ú©Ø³ Ú©Ø§ Ø§Ù†ØªØ¸Ø§Ù…
        </p>
      </div>

      {/* Messages */}
      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-600" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Station Profile Card (Dynamic Name & Details for Reports & PDF) */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-indigo-100 text-indigo-700">
              <Building2 className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-black text-slate-900">
                Ù¾Ù¹Ø±ÙˆÙ„ Ù¾Ù…Ù¾ Ù¾Ø±ÙˆÙØ§Ø¦Ù„ Ùˆ Ù†Ø§Ù… (Station Profile & Dynamic Header)
              </h3>
              <p className="text-xs text-slate-500">
                ÛŒÛØ§Úº Ø¯Ø±Ø¬ Ú©Ø±Ø¯Û Ù†Ø§Ù…ØŒ Ù¾ØªÛ Ø§ÙˆØ± ÙÙˆÙ† Ù†Ù…Ø¨Ø± Ø®ÙˆØ¯Ú©Ø§Ø± Ø·ÙˆØ± Ù¾Ø± ØªÙ…Ø§Ù… PDF Ø±Ù¾ÙˆØ±Ù¹Ø³ØŒ Ø§ÛŒÚ©Ø³Ù„ Ø§ÙˆØ± ÚˆÛŒØ´ Ø¨ÙˆØ±Úˆ Ù¾Ø± Ø¸Ø§ÛØ± ÛÙˆÚº Ú¯Û’
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveStation} className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-black text-slate-700 mb-1">
              Ù¾Ù…Ù¾ Ú©Ø§ Ù†Ø§Ù… (Station Name) *
            </label>
            <input
              type="text"
              required
              value={stationName}
              onChange={(e) => setStationName(e.target.value)}
              placeholder="Ù…Ø«Ù„Ø§Ù‹ Test Pump Sillanwali"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              ÙÙˆÙ† Ù†Ù…Ø¨Ø± (Phone)
            </label>
            <input
              type="text"
              value={stationPhone}
              onChange={(e) => setStationPhone(e.target.value)}
              placeholder="0300-1234567"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Ù¾ØªÛ Ùˆ Ø´ÛØ± (Address & City)
            </label>
            <input
              type="text"
              value={stationAddress}
              onChange={(e) => setStationAddress(e.target.value)}
              placeholder="Sillanwali Road, Sargodha"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-600"
            />
          </div>

          <div className="md:col-span-3 flex justify-end">
            <button
              type="submit"
              disabled={savingStation}
              className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all disabled:opacity-50"
            >
              {savingStation ? "Ù…Ø­ÙÙˆØ¸ ÛÙˆ Ø±ÛØ§ ÛÛ’..." : "Ù¾Ù…Ù¾ Ù¾Ø±ÙˆÙØ§Ø¦Ù„ Ù…Ø­ÙÙˆØ¸ Ú©Ø±ÛŒÚº (Save Station Profile)"}
            </button>
          </div>
        </form>
      </div>

      {/* Thermal Receipt Printer Settings Card (58mm / 80mm) */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-slate-100 gap-2">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-amber-100 text-amber-700">
              <Printer className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-black text-slate-900">
                تھرمل پرنٹر پیپر سائز (Thermal Receipt Paper Size)
              </h3>
              <p className="text-xs text-slate-500">
                رسید پرنٹ کرنے کے لیے اپنے تھرمل پرنٹر کے مطابق 58mm یا 80mm پیپر منتخب کریں (Default: 58mm)
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-black px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 self-start sm:self-auto">
            Active: {thermalPaperSize}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <button
            type="button"
            disabled={savingPaperSize}
            onClick={() => handleSavePaperSize("58mm")}
            className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
              thermalPaperSize === "58mm"
                ? "border-indigo-600 bg-indigo-50/70 shadow-sm"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div>
              <div className="text-sm font-black text-slate-900 font-mono">58mm Thermal Paper (Default)</div>
              <div className="text-xs text-slate-600 mt-0.5">چھوٹا بلوٹوتھ / موبائل پرنٹر رول (RawBT / POS-58)</div>
            </div>
            <div
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                thermalPaperSize === "58mm" ? "border-indigo-600 bg-indigo-600" : "border-slate-300"
              }`}
            >
              {thermalPaperSize === "58mm" && <div className="w-2 h-2 rounded-full bg-white" />}
            </div>
          </button>

          <button
            type="button"
            disabled={savingPaperSize}
            onClick={() => handleSavePaperSize("80mm")}
            className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
              thermalPaperSize === "80mm"
                ? "border-indigo-600 bg-indigo-50/70 shadow-sm"
                : "border-slate-200 bg-white hover:border-slate-300"
            }`}
          >
            <div>
              <div className="text-sm font-black text-slate-900 font-mono">80mm Thermal Paper</div>
              <div className="text-xs text-slate-600 mt-0.5">بڑا کاؤنٹر POS تھرمل پرنٹر رول (POS-80)</div>
            </div>
            <div
              className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                thermalPaperSize === "80mm" ? "border-indigo-600 bg-indigo-600" : "border-slate-300"
              }`}
            >
              {thermalPaperSize === "80mm" && <div className="w-2 h-2 rounded-full bg-white" />}
            </div>
          </button>
        </div>
      </div>

      {/* Fuel Rates Card */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 mb-4 border-b border-slate-100 gap-2">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
              <Fuel className="w-5 h-5" />
            </span>
            <div>
              <h3 className="text-base font-black text-slate-900">
                Ø±ÙˆØ²Ø§Ù†Û ÙÛŒÙˆÙ„ Ø±ÛŒÙ¹Ø³ (Daily Fuel Prices & Rates Configuration)
              </h3>
              <p className="text-xs text-slate-500">
                ÛŒÛØ§Úº Ù…Ù‚Ø±Ø± Ú©Ø±Ø¯Û Ø±ÛŒÙ¹Ø³ ÚˆÛŒØ´ Ø¨ÙˆØ±ÚˆØŒ Ø´ÙÙ¹ Ú©Ù„ÙˆØ²Ù†Ú¯ØŒ Ù†ÙˆØ²Ù„ Ù…ÛŒÙ¹Ø± Ø§ÙˆØ± ØªÙ…Ø§Ù… Ø§Ù†ÙˆØ§Ø¦Ø³Ø² Ù…ÛŒÚº ÙÙˆØ±ÛŒ Ø·ÙˆØ± Ù¾Ø± Ù„Ø§Ú¯Ùˆ ÛÙˆÚº Ú¯Û’
              </p>
            </div>
          </div>
          {lastRateUpdated && (
            <span className="text-[11px] font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full border border-slate-200 self-start sm:self-auto">
              Ø¢Ø®Ø±ÛŒ ØªØ¨Ø¯ÛŒÙ„ÛŒ: {lastRateUpdated}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
            <div>
              <div className="text-[10px] text-emerald-800 uppercase font-bold">Petrol (پٹرول)</div>
              <div className="text-lg font-black text-slate-900 font-mono">Rs. {petrolRate}</div>
              <div className="text-[10px] text-slate-400">Standard Motor Gasoline</div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500 shrink-0" />
            <div>
              <div className="text-[10px] text-amber-800 uppercase font-bold">Diesel (ڈیزل)</div>
              <div className="text-lg font-black text-slate-900 font-mono">Rs. {dieselRate}</div>
              <div className="text-[10px] text-slate-400">High Speed Diesel</div>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 border border-blue-200">
            <div className="w-2.5 h-2.5 rounded-full bg-blue-500 shrink-0" />
            <div>
              <div className="text-[10px] text-blue-800 uppercase font-bold">Super / HOBC (اوکٹین)</div>
              <div className="text-lg font-black text-slate-900 font-mono">Rs. {hioctaneRate}</div>
              <div className="text-[10px] text-slate-400">HOBC / Premium Octane</div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-100">
          <div className="text-xs text-slate-500 font-medium flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-slate-300" />
            <span>ریٹ تبدیل کرنے کے لیے صرف Daily Rates صفحہ استعمال کریں</span>
          </div>
          <a
            href="/rates"
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs shadow-md transition-all"
          >
            Daily Rates پر جائیں
          </a>
        </div>
      </div>

      {/* Dynamic Nozzles & Low Stock Threshold Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Dynamic Nozzles Counter Pill */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-black text-xl">
              {nozzlesList.length}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-slate-900 text-sm">
                  Ù…ØªØ­Ø±Ú© Ù†ÙˆØ²Ù„Ø² (Dynamic Nozzles)
                </span>
                <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] text-indigo-700 font-bold">
                  4 ØªØ§ 20 Ù†ÙˆØ²Ù„Ø²
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium mt-0.5">
                ÙØ¹Ø§Ù„ Ù†ÙˆØ²Ù„Ø² Ú©ÛŒ Ú©Ù„ ØªØ¹Ø¯Ø§Ø¯
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-slate-500 font-medium">Ø¨Ø§Ù‚ÛŒ Ú¯Ù†Ø¬Ø§Ø¦Ø´:</div>
            <div className="text-xs font-mono font-black text-emerald-700">
              {20 - nozzlesList.length} Ù…Ø²ÛŒØ¯ Ù†ÙˆØ²Ù„Ø²
            </div>
          </div>
        </div>

        {/* Low Stock Threshold Setting Card */}
        <div className="bg-gradient-to-br from-amber-50 via-orange-50 to-amber-100 rounded-2xl p-5 border-l-4 border-amber-500 border border-amber-200/70 shadow-md flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-amber-200 text-amber-800 flex items-center justify-center font-black text-xl">
              âš ï¸
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-slate-900 text-sm">
                  Ú©Ù… Ø§Ø³Ù¹Ø§Ú© Ø§Ù„Ø±Ù¹ Ú©ÛŒ Ø­Ø¯ (Low Stock Alert)
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-200/70 text-amber-900 text-[10px] font-bold">
                  Editable
                </span>
              </div>
              <p className="text-xs text-amber-900 font-medium mt-0.5">
                Ù¹ÛŒÙ†Ú© Ú¯Ù†Ø¬Ø§Ø¦Ø´ Ú©Ø§ Ú©ØªÙ†Ø§ ÙÛŒØµØ¯ Ø¨Ø§Ù‚ÛŒ Ø±ÛÙ†Û’ Ù¾Ø± Ø§Ù„Ø±Ù¹ Ø¢Ø¦Û’
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveThreshold} className="flex items-center gap-2">
            <div className="relative w-20">
              <input
                type="number"
                min="5"
                max="50"
                step="1"
                required
                value={lowStockThreshold}
                onChange={(e) => setLowStockThreshold(e.target.value)}
                className="w-full pr-6 pl-2 py-1.5 rounded-xl border border-amber-300 font-mono font-black text-center text-sm text-slate-900 bg-white"
              />
              <span className="absolute right-2 top-2 text-xs font-bold text-slate-500">%</span>
            </div>
            <button
              type="submit"
              disabled={savingThreshold}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition-all hover:scale-102 disabled:opacity-50"
            >
              {savingThreshold ? "..." : "Ù…Ø­ÙÙˆØ¸"}
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* SECTION 1: TANKS MANAGEMENT */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-md">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Droplet className="w-4 h-4 text-cyan-600" />
              <span>Ù†ÛŒØ§ Ø§Ù†ÚˆØ±Ú¯Ø±Ø§Ø¤Ù†Úˆ Ù¹ÛŒÙ†Ú© Ø¨Ù†Ø§Ø¦ÛŒÚº (Add Tank)</span>
            </h2>

            <form onSubmit={handleAddTank} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Ù¹ÛŒÙ†Ú© Ú©Ø§ Ù†Ø§Ù… (Tank Name)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Tank 4 (Super Petrol)"
                  value={tankName}
                  onChange={(e) => setTankName(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Ø§ÛŒÙ†Ø¯Ú¾Ù† Ú©ÛŒ Ù‚Ø³Ù… (Fuel Type)
                </label>
                <select
                  value={fuelType}
                  onChange={(e) => setFuelType(e.target.value as any)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:border-indigo-500"
                >
                  <option value="Petrol">Super Petrol (Ù¾Ù¹Ø±ÙˆÙ„)</option>
                  <option value="Diesel">High Speed Diesel (ÚˆÛŒØ²Ù„)</option>
                  <option value="HiOctane">Hi-Octane HOBC (Ø§ÙˆÚ©Ù¹ÛŒÙ†)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Ú©Ù„ Ú¯Ù†Ø¬Ø§Ø¦Ø´ Ù„ÛŒÙ¹Ø±Ø² (Capacity)
                  </label>
                  <input
                    type="number"
                    step="100"
                    required
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-300 text-sm font-mono font-black text-slate-900 focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                    Ù…ÙˆØ¬ÙˆØ¯Û Ø§Ø³Ù¹Ø§Ú© (Initial Stock)
                  </label>
                  <input
                    type="number"
                    step="100"
                    required
                    value={initialStock}
                    onChange={(e) => setInitialStock(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-300 text-sm font-mono font-black text-slate-900 focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={addingTank}
                  className="px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs shadow-md transition-all hover:scale-102 disabled:opacity-50"
                >
                  {addingTank ? "Ø´Ø§Ù…Ù„ ÛÙˆ Ø±ÛØ§ ÛÛ’..." : "Ù¹ÛŒÙ†Ú© Ø´Ø§Ù…Ù„ Ú©Ø±ÛŒÚº (Create Tank)"}
                </button>
              </div>
            </form>
          </div>

          {/* Tanks List */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-md">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                ÙØ¹Ø§Ù„ Ù¹ÛŒÙ†Ú©Ø³ (Active Fuel Tanks)
              </span>
              <span className="text-xs text-slate-500 font-mono font-bold">({tanksList.length} tanks)</span>
            </div>

            <div className="p-4 space-y-3">
              {tanksList.map((tank) => {
                const pct = Math.min(100, Math.round((tank.current_stock / tank.capacity) * 100));

                return (
                  <div key={tank.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <div className="font-bold text-slate-900 text-sm">{tank.name}</div>
                        <div className="text-[11px] text-slate-500 font-medium">
                          {tank.fuel_type} â€¢ Ù…Ù†Ø³Ù„Ú© Ù†ÙˆØ²Ù„Ø²: {tank.nozzles?.length || 0}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-xs text-slate-900">
                          {formatLitres(tank.current_stock)} / {formatLitres(tank.capacity)}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => openEditTank(tank)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                            title="Edit Tank (Ù¹ÛŒÙ†Ú© Ù…ÛŒÚº ØªØ±Ù…ÛŒÙ…)"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          {tanksList.length > 1 && (
                            <button
                              onClick={() => handleDeleteTank(tank.id)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                              title="Delete Tank"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          tank.fuel_type === "Diesel"
                            ? "bg-amber-500"
                            : tank.fuel_type === "HiOctane"
                            ? "bg-pink-500"
                            : "bg-emerald-500"
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* SECTION 2: NOZZLES MANAGEMENT (4 to 20 Dynamic) */}
        <div className="space-y-4">
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-md">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Gauge className="w-4 h-4 text-indigo-600" />
              <span>Ù†Ø¦ÛŒ Ù†ÙˆØ²Ù„ Ø´Ø§Ù…Ù„ Ú©Ø±ÛŒÚº (Add Dynamic Nozzle)</span>
            </h2>

            <form onSubmit={handleAddNozzle} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Ù†ÙˆØ²Ù„ Ú©Ø§ Ù†Ø§Ù… (Nozzle Name)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Nozzle 7"
                  value={nozzleName}
                  onChange={(e) => setNozzleName(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
                  Ú©ÙˆÙ† Ø³Û’ Ù¹ÛŒÙ†Ú© Ø³Û’ Ù…Ù†Ø³Ù„Ú© ÛÙˆØŸ (Linked Tank)
                </label>
                <select
                  value={selectedTankId}
                  onChange={(e) => setSelectedTankId(e.target.value)}
                  className="w-full py-2.5 px-3 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white focus:border-indigo-500"
                >
                  {tanksList.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} [{t.fuel_type}]
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={addingNozzle || nozzlesList.length >= 20}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all hover:scale-102 disabled:opacity-50"
                >
                  {addingNozzle ? "Ø´Ø§Ù…Ù„ ÛÙˆ Ø±ÛÛŒ ÛÛ’..." : "Ù†ÙˆØ²Ù„ Ø´Ø§Ù…Ù„ Ú©Ø±ÛŒÚº (Add Nozzle)"}
                </button>
              </div>
            </form>
          </div>

          {/* Nozzles Grid / List */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-md">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-slate-800">
                ÙØ¹Ø§Ù„ Ù†ÙˆØ²Ù„Ø² Ù„Ø³Ù¹ ({nozzlesList.length} Active Nozzles)
              </span>
              <span className="text-[10px] text-slate-500 font-bold">
                Minimum 4 Required
              </span>
            </div>

            <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[460px] overflow-y-auto">
              {nozzlesList.map((nz) => {
                let badge = "bg-emerald-50 border-emerald-200 text-emerald-800";
                if (nz.fuelType === "Diesel") badge = "bg-amber-50 border-amber-200 text-amber-800";
                if (nz.fuelType === "HiOctane") badge = "bg-pink-50 border-pink-200 text-pink-800";

                return (
                  <div
                    key={nz.id}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between group hover:border-indigo-300 transition-colors"
                  >
                    <div>
                      <div className="font-bold text-slate-900 text-xs flex items-center gap-2">
                        <Gauge className="w-3.5 h-3.5 text-indigo-600" />
                        <span>{nz.name}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 font-medium mt-1">
                        {nz.tankName || "Tank"}
                      </div>
                      <div className="mt-1">
                        <span className={`px-2 py-0.5 rounded-full border text-[9px] font-bold ${badge}`}>
                          {nz.fuelType}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => openEditNozzle(nz)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        title="Edit Nozzle (Ù†ÙˆØ²Ù„ Ù…ÛŒÚº ØªØ±Ù…ÛŒÙ…)"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteNozzle(nz.id)}
                        disabled={nozzlesList.length <= 4}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 disabled:hover:text-slate-400 transition-colors"
                        title={nozzlesList.length <= 4 ? "Cannot delete: Minimum 4 nozzles required" : "Delete Nozzle"}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* MODAL: EDIT TANK */}
      {showEditTankModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-cyan-100 text-cyan-700">
                  <Pencil className="w-5 h-5" />
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  Ù¹ÛŒÙ†Ú© Ú©ÛŒ ØªÙØµÛŒÙ„Ø§Øª Ù…ÛŒÚº ØªØ±Ù…ÛŒÙ… (Edit Tank)
                </h3>
              </div>
              <button
                onClick={() => setShowEditTankModal(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                âœ•
              </button>
            </div>

            <form onSubmit={handleUpdateTank} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Ù¹ÛŒÙ†Ú© Ú©Ø§ Ù†Ø§Ù… (Tank Name)
                </label>
                <input
                  type="text"
                  required
                  value={editTankName}
                  onChange={(e) => setEditTankName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Ø§ÛŒÙ†Ø¯Ú¾Ù† Ú©ÛŒ Ù‚Ø³Ù… (Fuel Type)
                </label>
                <select
                  value={editTankFuelType}
                  onChange={(e) => setEditTankFuelType(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white"
                >
                  <option value="Petrol">Super Petrol (Ù¾ÛŒÙ¹Ø±ÙˆÙ„)</option>
                  <option value="Diesel">High Speed Diesel (ÚˆÛŒØ²Ù„)</option>
                  <option value="HiOctane">Hi-Octane HOBC (ÛØ§Ø¦ÛŒ Ø§ÙˆÚ©Ù¹ÛŒÙ†)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Ù¹ÛŒÙ†Ú© Ú¯Ù†Ø¬Ø§Ø¦Ø´ Ù„ÛŒÙ¹Ø±Ø² (Capacity Litres)
                </label>
                <input
                  type="number"
                  required
                  value={editTankCapacity}
                  onChange={(e) => setEditTankCapacity(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-mono font-bold text-slate-900 focus:border-indigo-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditTankModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Ù…Ù†Ø³ÙˆØ® (Cancel)
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs shadow-md transition-all hover:scale-102"
                >
                  ØªØ¨Ø¯ÛŒÙ„ÛŒ Ù…Ø­ÙÙˆØ¸ Ú©Ø±ÛŒÚº (Save Changes)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDIT NOZZLE */}
      {showEditNozzleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-2 rounded-xl bg-indigo-100 text-indigo-700">
                  <Pencil className="w-5 h-5" />
                </span>
                <h3 className="text-lg font-black text-slate-900">
                  Ù†ÙˆØ²Ù„ Ú©ÛŒ Ø³ÛŒÙ¹Ù†Ú¯Ø² Ù…ÛŒÚº ØªØ±Ù…ÛŒÙ… (Edit Nozzle)
                </h3>
              </div>
              <button
                onClick={() => setShowEditNozzleModal(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold"
              >
                âœ•
              </button>
            </div>

            <form onSubmit={handleUpdateNozzle} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Ù†ÙˆØ²Ù„ Ú©Ø§ Ù†Ø§Ù… (Nozzle Name)
                </label>
                <input
                  type="text"
                  required
                  value={editNozzleName}
                  onChange={(e) => setEditNozzleName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Ù…Ù†Ø³Ù„Ú© Ù¹ÛŒÙ†Ú© Ùˆ Ø§ÛŒÙ†Ø¯Ú¾Ù† (Linked Tank & Fuel)
                </label>
                <select
                  value={editNozzleTankId}
                  onChange={(e) => setEditNozzleTankId(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-slate-300 text-sm font-bold text-slate-900 bg-white"
                >
                  {tanksList.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} [{t.fuel_type}]
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-500 mt-1">
                  Ù¹ÛŒÙ†Ú© ØªØ¨Ø¯ÛŒÙ„ Ú©Ø±Ù†Û’ Ø³Û’ Ù†ÙˆØ²Ù„ Ú©Ø§ Ø§ÛŒÙ†Ø¯Ú¾Ù† (Fuel Type) Ø®ÙˆØ¯Ú©Ø§Ø± Ø·ÙˆØ± Ù¾Ø± ØªØ¨Ø¯ÛŒÙ„ ÛÙˆ Ø¬Ø§Ø¦Û’ Ú¯Ø§Û”
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowEditNozzleModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100"
                >
                  Ù…Ù†Ø³ÙˆØ® (Cancel)
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs shadow-md transition-all hover:scale-102"
                >
                  ØªØ¨Ø¯ÛŒÙ„ÛŒ Ù…Ø­ÙÙˆØ¸ Ú©Ø±ÛŒÚº (Save Changes)
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


