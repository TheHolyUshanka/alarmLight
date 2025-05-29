

//const url = 'http://192.168.0.11:9123/elgato/lights';

export type alarmData = {
    id: number
    startTime: Date
    endTime: Date
    days: {
        Monday: boolean
        Tuesday: boolean
        Wednessday: boolean
        Thursday: boolean
        Friday: boolean
        Saturday: boolean
        Sunday: boolean
    }
    on: boolean
    repeat: boolean
}

export type Light = {
    ip: string;
    name: string;
};

export async function testKeyLightToggle(ip: string): Promise<void> {
    const url = `http://${ip}:9123/elgato/lights`;

    const payload = {
        numberOfLights: 1,
        lights: [
            {
                on: 1, // Turn on the light
                brightness: 78, // Brightness level
                temperature: 143 //(143 - 344) (fx 143 / 0.05 = 2860 ≈ 2900K)
            }
        ]
    };

    try {
        const response = await fetch(url, {
            method: 'PUT',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            const result = await response.json();
            console.log("Key Light response:", result);
        } else {
            console.error(`Failed to toggle Key Light. Status: ${response.status}`);
            const errorText = await response.text();
            console.error("Response Error:", errorText);
        }
    } catch (error) {
        console.error("An error occurred:", error);
    }
}

export const COLORS = {
    light: "#3c3e43",
    dark: "#1f1f23",
    blue: "#234cc4",
    green: "#11900b",
    white: "#dce2eb",
    red: "#b51026"
};

export function formatTime(date: Date | string): string {
    let tmp: Date;

    if (typeof date === "string") {
        tmp = new Date(Date.parse(date));
    } else {
        tmp = date;
    }

    return tmp.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function compareTimes(a: alarmData, b: alarmData): number {
    const toMinutes = (time: string) => {
        const [hours, minutes] = time.split(":").map(Number);
        return hours * 60 + minutes;
    };

    return toMinutes(formatTime(a.startTime)) - toMinutes(formatTime(b.startTime));
}
