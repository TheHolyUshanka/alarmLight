import { View, StyleSheet, Text, Switch, Button, TouchableOpacity } from "react-native";
import { alarmData, COLORS, formatTime } from "../util";
import Icon from 'react-native-vector-icons/MaterialIcons';
import WeekdayShower from "./WeekdayShower";
import Database from "../handlers/Database";
import { useState } from "react";

// interface AlarmComponentProps {
//     name: string;
//     timeStart: string;
//     timeEnd: string;
//     onOff: boolean;
// }

interface AlarmComponentProps {
    alarm: alarmData
    openSettings: () => void
}

const AlarmComponent = (props: AlarmComponentProps) => {

    const [toggleOn, setToggleOn] = useState(props.alarm.on)

    function turnOnOff(on: boolean) {
        Database.updateAlarm(props.alarm, {...props.alarm, on: on})
        setToggleOn(on)
    }

    const anyDaysActive = Object.values(props.alarm.days).some(value => value); //is a single timer or a repeat alarm with a day


    return (
        <View style={styles.item}>
            <View style={styles.topContainer}>
                <Text style={styles.alarmText}>{formatTime(props.alarm.startTime)}</Text>
                <Text style={styles.alarmText}>-</Text>
                <Text style={styles.alarmText}>{formatTime(props.alarm.endTime)}</Text>
            </View>
            <View style={styles.bottomContainer}>
                {anyDaysActive && <View style={styles.weekContainer}>
                    <WeekdayShower on={props.alarm.days.Monday} name={"M"} size={24}/>
                    <WeekdayShower on={props.alarm.days.Tuesday} name={"T"} size={24}/>
                    <WeekdayShower on={props.alarm.days.Wednessday} name={"W"} size={24}/>
                    <WeekdayShower on={props.alarm.days.Thursday} name={"T"} size={24}/>
                    <WeekdayShower on={props.alarm.days.Friday} name={"F"} size={24}/>
                    <WeekdayShower on={props.alarm.days.Saturday} name={"S"} size={24}/>
                    <WeekdayShower on={props.alarm.days.Sunday} name={"S"} size={24}/>
                </View>}
                <View style={styles.bottomContainerRight}>
                    <Switch
                        value={toggleOn}
                        onValueChange={(e) => turnOnOff(e)}
                    />
                    <TouchableOpacity>
                        <Icon 
                            name="settings" 
                            size={27} 
                            onPress={props.openSettings}
                            color="#000" />
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
};

export default AlarmComponent;

const styles = StyleSheet.create({
    item: {
        backgroundColor: COLORS.light,
        borderRadius: 24,
        width: "100%",
        flexDirection: "column",
        alignItems: "center",
        paddingTop: 4,
        display: "flex",
        justifyContent: "space-around",
    },
    topContainer: {
        width: "90%",
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between"
    },
    alarmText: {
        fontSize: 48,
        includeFontPadding: false,
        textAlignVertical: "bottom",
        color: COLORS.white,
    },
    bottomContainer: {
        width: "90%",
        display: "flex",
        flexDirection: "row",
        justifyContent: "flex-end",
        alignItems: "center",
        gap: 16,
    },
    bottomContainerRight: {
        display: "flex",
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 4,
        
    },
    weekContainer: {
        display: "flex",
        flexGrow: 1,
        flexDirection: "row",
        justifyContent: "space-between",
    },
});
