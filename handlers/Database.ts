// import { Platform } from 'react-native';

// let SQLite: any;

// switch (Platform.OS) {
//     case 'web':
//         // Use IndexedDB or AsyncStorage for web (SQLite is NOT supported)
//         SQLite = require('@react-native-async-storage/async-storage');
//         break;
//     case 'android':
//     case 'ios':
//         // Use SQLite for Android & iOS
//         SQLite = require('react-native-sqlite-storage');
//         break;
//     // case 'windows':
//     //     // Use SQLite for Windows (via react-native-windows-sqlite)
//     //     SQLite = require('react-native-windows-sqlite').default;
//     //     break;
//     // case 'macos':
//     //     // Use SQLite for macOS (via react-native-macos-sqlite-storage)
//     //     SQLite = require('react-native-macos-sqlite-storage');
//     //     break;
//     default:
//         throw new Error(Platform.OS);
// }



import AsyncStorage from '@react-native-async-storage/async-storage';
import type { HueBridgeRecord, SavedTarget } from '../src/lights/types';
import { isValidSchedule } from '../src/screens/alarm/sleepLimits';
import {
    DEFAULT_LIGHT_RAMP,
    DEFAULT_SLEEP_SCHEDULE,
    MAX_RAMP_MINUTES,
    MIN_RAMP_MINUTES,
    type LightRampSettings,
} from '../src/screens/alarm/rampSettings';
import type { HomeCity } from '../src/screens/alarm/homeCity';
import type { SleepSchedule } from '../src/screens/alarm/types';
import { wrapMinutes } from '../src/utils/time';
import { alarmData } from '../util';


const ALARMS_KEY = 'alarms';
const LIGHTS_KEY = 'lights';
const BRIDGES_KEY = 'hueBridges';
const SCHEDULE_KEY = 'sleepSchedule';
const RAMP_KEY = 'lightRamp';
const HOME_CITY_KEY = 'homeCity';

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readList(raw: string | null): unknown[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw) as unknown;
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function parseTarget(value: unknown): SavedTarget | null {
    if (!isRecord(value)) return null;

    if (value.kind === 'elgato' && typeof value.id === 'string' && typeof value.name === 'string' && typeof value.ip === 'string') {
        return {
            id: value.id,
            kind: 'elgato',
            name: value.name,
            ip: value.ip,
            port: typeof value.port === 'number' ? value.port : 9123,
            serialNumber: typeof value.serialNumber === 'string' ? value.serialNumber : null,
            model: typeof value.model === 'string' ? value.model : null,
        };
    }

    if (value.kind === undefined && typeof value.ip === 'string' && typeof value.name === 'string') {
        return {
            id: value.ip,
            kind: 'elgato',
            name: value.name,
            ip: value.ip,
            port: 9123,
            serialNumber: null,
            model: null,
        };
    }

    if (
        value.kind === 'hue-room' &&
        typeof value.id === 'string' &&
        typeof value.name === 'string' &&
        typeof value.bridgeId === 'string' &&
        typeof value.groupId === 'string'
    ) {
        return {
            id: value.id,
            kind: 'hue-room',
            name: value.name,
            bridgeId: value.bridgeId,
            groupId: value.groupId,
            groupKind: value.groupKind === 'zone' ? 'zone' : 'room',
        };
    }

    if (
        value.kind === 'hue-selection' &&
        typeof value.id === 'string' &&
        typeof value.name === 'string' &&
        typeof value.bridgeId === 'string' &&
        Array.isArray(value.lightIds)
    ) {
        const lightIds = value.lightIds.filter((id): id is string => typeof id === 'string');
        if (lightIds.length === 0) return null;
        return { id: value.id, kind: 'hue-selection', name: value.name, bridgeId: value.bridgeId, lightIds };
    }

    return null;
}

function parseBridge(value: unknown): HueBridgeRecord | null {
    if (!isRecord(value)) return null;
    if (typeof value.id !== 'string' || typeof value.ip !== 'string' || typeof value.username !== 'string') return null;
    return {
        id: value.id,
        name: typeof value.name === 'string' && value.name.trim() ? value.name : 'Hue Bridge',
        ip: value.ip,
        port: typeof value.port === 'number' ? value.port : 80,
        username: value.username,
    };
}

function parseHomeCity(value: unknown): HomeCity | null {
    if (!isRecord(value)) return null;
    const { name, country, latitude, longitude, timeZone } = value;
    if (typeof name !== 'string' || name.trim() === '') return null;
    if (typeof country !== 'string' || country.trim() === '') return null;
    if (typeof latitude !== 'number' || !Number.isFinite(latitude)) return null;
    if (typeof longitude !== 'number' || !Number.isFinite(longitude)) return null;
    if (typeof timeZone !== 'string' || timeZone.trim() === '') return null;
    return { name, country, latitude, longitude, timeZone };
}

function parseMinute(value: unknown, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
    return wrapMinutes(Math.round(value));
}

function parseSchedule(value: unknown): SleepSchedule {
    if (!isRecord(value)) return DEFAULT_SLEEP_SCHEDULE;
    const schedule = {
        bedtime: parseMinute(value.bedtime, DEFAULT_SLEEP_SCHEDULE.bedtime),
        wakeUp: parseMinute(value.wakeUp, DEFAULT_SLEEP_SCHEDULE.wakeUp),
    };
    return isValidSchedule(schedule) ? schedule : DEFAULT_SLEEP_SCHEDULE;
}

function parseDuration(value: unknown, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
    return Math.max(MIN_RAMP_MINUTES, Math.min(MAX_RAMP_MINUTES, Math.round(value)));
}

function parseBrightness(value: unknown, fallback: number): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
    return Math.max(1, Math.min(100, Math.round(value)));
}

function parseTargetIds(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0))];
}

function parseRamp(value: unknown): LightRampSettings {
    if (!isRecord(value)) return DEFAULT_LIGHT_RAMP;
    return {
        enabled: typeof value.enabled === 'boolean' ? value.enabled : DEFAULT_LIGHT_RAMP.enabled,
        dimDuration: parseDuration(value.dimDuration, DEFAULT_LIGHT_RAMP.dimDuration),
        brightenDuration: parseDuration(value.brightenDuration, DEFAULT_LIGHT_RAMP.brightenDuration),
        dimStartBrightness: parseBrightness(value.dimStartBrightness, DEFAULT_LIGHT_RAMP.dimStartBrightness),
        dimEndBrightness: parseBrightness(value.dimEndBrightness, DEFAULT_LIGHT_RAMP.dimEndBrightness),
        brightenStartBrightness: parseBrightness(value.brightenStartBrightness, DEFAULT_LIGHT_RAMP.brightenStartBrightness),
        brightenEndBrightness: parseBrightness(value.brightenEndBrightness, DEFAULT_LIGHT_RAMP.brightenEndBrightness),
        targetIds: parseTargetIds(value.targetIds),
    };
}

/** AlarmManager reads a copy of whatever was just saved, including new light addresses. */
function syncNativePlan(): void {
    void import('../src/lights/syncNativePlan').then((module) => {
        void module.syncNativePlan();
    });
}

export default class Database {
    public static async getAlarms(): Promise<alarmData[]> {
        const alarms = await AsyncStorage.getItem(ALARMS_KEY);
        return alarms ? JSON.parse(alarms) : [];
    }

    public static async setAlarm(alarm: alarmData): Promise<alarmData[]> {
        const alarms = await Database.getAlarms();
        alarms.push({ ...alarm, id: Date.now() });
        await AsyncStorage.setItem(ALARMS_KEY, JSON.stringify(alarms));
        return alarms;
    }

    public static async removeAlarm(removeAlarm: alarmData): Promise<alarmData[]> {
        let alarms = await Database.getAlarms();

        const updatedAlarms = alarms.filter((alarm) => alarm.id !== removeAlarm.id);

        await AsyncStorage.setItem(ALARMS_KEY, JSON.stringify(updatedAlarms));
        return updatedAlarms;
    }

    public static async updateAlarm(oldAlarm: alarmData, newAlarm: alarmData): Promise<alarmData[]> {
        let alarms = await Database.getAlarms();

        const updatedAlarms = alarms.map(alarm =>
            alarm.id === oldAlarm.id ? { ...newAlarm, id: oldAlarm.id } : alarm
        );

        await AsyncStorage.setItem(ALARMS_KEY, JSON.stringify(updatedAlarms));
        return updatedAlarms;
    }



    public static async getTargets(): Promise<SavedTarget[]> {
        const raw = await AsyncStorage.getItem(LIGHTS_KEY);
        return readList(raw).map(parseTarget).filter((target): target is SavedTarget => target !== null);
    }

    public static async upsertTarget(target: SavedTarget): Promise<SavedTarget[]> {
        const targets = await Database.getTargets();
        const index = targets.findIndex((item) => item.id === target.id);
        const next = index === -1 ? [...targets, target] : targets.map((item) => (item.id === target.id ? target : item));
        await AsyncStorage.setItem(LIGHTS_KEY, JSON.stringify(next));
        syncNativePlan();
        return next;
    }

    public static async removeTarget(id: string): Promise<SavedTarget[]> {
        const targets = (await Database.getTargets()).filter((target) => target.id !== id);
        await AsyncStorage.setItem(LIGHTS_KEY, JSON.stringify(targets));
        const ramp = await Database.getLightRamp();
        if (ramp.targetIds.includes(id)) {
            await Database.setLightRamp({ ...ramp, targetIds: ramp.targetIds.filter((item) => item !== id) });
        } else {
            syncNativePlan();
        }
        return targets;
    }

    public static async getHueBridges(): Promise<HueBridgeRecord[]> {
        const raw = await AsyncStorage.getItem(BRIDGES_KEY);
        return readList(raw).map(parseBridge).filter((bridge): bridge is HueBridgeRecord => bridge !== null);
    }

    public static async upsertHueBridge(bridge: HueBridgeRecord): Promise<HueBridgeRecord[]> {
        const bridges = await Database.getHueBridges();
        const index = bridges.findIndex((item) => item.id.toLowerCase() === bridge.id.toLowerCase());
        const next = index === -1 ? [...bridges, bridge] : bridges.map((item, itemIndex) => (itemIndex === index ? bridge : item));
        await AsyncStorage.setItem(BRIDGES_KEY, JSON.stringify(next));
        syncNativePlan();
        return next;
    }

    public static async getSleepSchedule(): Promise<SleepSchedule> {
        const raw = await AsyncStorage.getItem(SCHEDULE_KEY);
        if (!raw) return DEFAULT_SLEEP_SCHEDULE;
        try {
            return parseSchedule(JSON.parse(raw) as unknown);
        } catch {
            return DEFAULT_SLEEP_SCHEDULE;
        }
    }

    public static async setSleepSchedule(schedule: SleepSchedule): Promise<void> {
        if (!isValidSchedule(schedule)) return;
        await AsyncStorage.setItem(SCHEDULE_KEY, JSON.stringify(schedule));
        syncNativePlan();
    }

    public static async getLightRamp(): Promise<LightRampSettings> {
        const raw = await AsyncStorage.getItem(RAMP_KEY);
        if (!raw) return DEFAULT_LIGHT_RAMP;
        try {
            return parseRamp(JSON.parse(raw) as unknown);
        } catch {
            return DEFAULT_LIGHT_RAMP;
        }
    }

    public static async setLightRamp(ramp: LightRampSettings): Promise<void> {
        await AsyncStorage.setItem(RAMP_KEY, JSON.stringify(parseRamp(ramp)));
        syncNativePlan();
    }

    public static async getHomeCity(): Promise<HomeCity | null> {
        const raw = await AsyncStorage.getItem(HOME_CITY_KEY);
        if (!raw) return null;
        try {
            return parseHomeCity(JSON.parse(raw) as unknown);
        } catch {
            return null;
        }
    }

    /** Display-only. Does not reschedule light alarms. */
    public static async setHomeCity(city: HomeCity): Promise<void> {
        const parsed = parseHomeCity(city);
        if (!parsed) return;
        await AsyncStorage.setItem(HOME_CITY_KEY, JSON.stringify(parsed));
    }
}