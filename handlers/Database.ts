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
import { alarmData, Light } from '../util';


const ALARMS_KEY = 'alarms';
const LIGHTS_KEY = 'lights';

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



    public static async getLights(): Promise<Light[]> {
        const lights = await AsyncStorage.getItem(LIGHTS_KEY);
        return lights ? JSON.parse(lights) : [];
    }

    public static async setLight(light: Light): Promise<void> {
        const lights = await Database.getLights();
        lights.push(light);
        await AsyncStorage.setItem(LIGHTS_KEY, JSON.stringify(lights));
    }

    public static async removeLight(index: number): Promise<void> {
        let lights = await Database.getLights();
        lights.splice(index, 1);
        await AsyncStorage.setItem(LIGHTS_KEY, JSON.stringify(lights));
    }
}