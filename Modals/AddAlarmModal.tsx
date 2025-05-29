import { Modal, Text, StyleSheet, Button, View, SafeAreaView, Pressable } from "react-native";
import { useEffect, useState } from "react";
import DateTimePickerModal from "react-native-modal-datetime-picker";
import WeekdayShower from "../components/WeekdayShower";
import { alarmData, COLORS, formatTime } from "../util";
import Database from "../handlers/Database";

interface addAlarmModalProps {
    visible: boolean
    closeDown: () => void
    updateAlarms: (updater: (prev: alarmData[]) => alarmData[]) => void;
}

export default function AddAlarmModal (props: addAlarmModalProps) {

    //fields
    const timeDiff = 30

    //states
    const [showStartTime, setShowStartTime] = useState(false);
    const [showEndTime, setShowEndTime] = useState(false);
    const [Alarm, setAlarm] = useState<alarmData>({ //set defualt for new alarm data
        id: Date.now(),
        startTime: new Date,
        endTime: new Date,
        days: {
            Monday: false,
            Tuesday: false,
            Wednessday: false,
            Thursday: false,
            Friday: false,
            Saturday: false,
            Sunday: false,
        },
        on: true,
        repeat: false,
    })

    //effects
    useEffect(() => { //reset the alarm data when it becomes visible
        if (props.visible) { 
            setAlarm({
                id: Date.now(),
                startTime: new Date,
                endTime: new Date,
                days: {
                    Monday: false,
                    Tuesday: false,
                    Wednessday: false,
                    Thursday: false,
                    Friday: false,
                    Saturday: false,
                    Sunday: false,
                },
                on: true,
                repeat: false, 
            })
        }
    }, [props.visible])
    
    //fucntions
    function confirmtStartTime(date: Date) {
        const adjustedStartTime = new Date(date)
        adjustedStartTime.setMinutes(date.getMinutes() + timeDiff);
    
        setAlarm((pre) => ({...pre, startTime: date, endTime: adjustedStartTime}));
        setShowEndTime(false);
    }

    function confirmEndTime(date: Date) {
        const adjustedStartTime = new Date(date)
        adjustedStartTime.setMinutes(date.getMinutes() - timeDiff);
    
        setAlarm((pre) => ({...pre, endTime: date, startTime: adjustedStartTime}));
        setShowEndTime(false);
    }
    

    function changeDay(newValue: boolean, name: string) {
        setAlarm((pre) => ({...pre, days: {...pre.days, [name]: newValue}}));
    }

    function addAlarm() {
        Database.setAlarm(Alarm);
        props.updateAlarms((pre: alarmData[]) => [...pre, Alarm]);
        props.closeDown();
    }
    


    //UI
    return (
        <Modal visible={props.visible} animationType="slide" onRequestClose={props.closeDown} transparent={true}>
            <Pressable  style={styles.alarmModal} onPress={props.closeDown}>
                <View style={styles.alarmContainer}  onStartShouldSetResponder={() => true}>


                    <View style={styles.contentArea}>


                        <View style={styles.timeSelecterContainer}>
                            <Text style={styles.timeSelecterText} onPress={() => setShowStartTime(true)}>
                                {formatTime(Alarm.startTime)}
                            </Text>
                            <Text style={{...styles.timeSelecterText, backgroundColor: COLORS.light, padding: 0}} onPress={() => setShowStartTime(true)}>
                                -
                            </Text>
                            <Text style={styles.timeSelecterText} onPress={() => setShowEndTime(true)}>
                                {formatTime(Alarm.endTime)}
                            </Text>
                        </View>


                        <View style={styles.weekContainer}>
                            <WeekdayShower on={Alarm.days.Monday} name={"Monday"} size={32} onClick={changeDay}/>
                            <WeekdayShower on={Alarm.days.Tuesday} name={"Tuesday"} size={32} onClick={changeDay}/>
                            <WeekdayShower on={Alarm.days.Wednessday} name={"Wednessday"} size={32} onClick={changeDay}/>
                            <WeekdayShower on={Alarm.days.Thursday} name={"Thursday"} size={32} onClick={changeDay}/>
                            <WeekdayShower on={Alarm.days.Friday} name={"Friday"} size={32} onClick={changeDay}/>
                            <WeekdayShower on={Alarm.days.Saturday} name={"Saturday"} size={32} onClick={changeDay}/>
                            <WeekdayShower on={Alarm.days.Sunday} name={"Sunday"} size={32} onClick={changeDay}/>
                        </View>


                        <View style={styles.buttonContainer}>
                            <Button title="Cancel" color={COLORS.blue} onPress={props.closeDown} />
                            <Button title="    Add    " color={COLORS.green} onPress={() => addAlarm()}/>
                        </View>
                    </View>



                    <DateTimePickerModal
                        isVisible={showStartTime}
                        mode="time"
                        onConfirm={(e) => confirmtStartTime(e)}
                        onCancel={() => setShowStartTime(false)}
                    />
                    <DateTimePickerModal
                        isVisible={showEndTime}
                        mode="time"
                        onConfirm={(e) => confirmEndTime(e)}
                        onCancel={() => setShowEndTime(false)}
                    />

                </View>
            </Pressable >
        </Modal>
    );
};


const styles = StyleSheet.create({
    alarmModal: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "rgba(0,0,0,0.65)", //dim the background
    },
    alarmContainer: {
        backgroundColor: COLORS.light,
        borderRadius: 16,
        width: "75%",
        height: "60%",
        justifyContent: "center",
        alignItems: "center",
    },
    contentArea: {
        width: "90%",
        height: "90%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        alignItems: "center"
    },
    weekContainer: {
        width: "100%",
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between"
    },
    timeSelecterContainer: {
        display: "flex",
        justifyContent: "center",
        alignItems: "center"
    },
    timeSelecterText: {
        fontSize: 64,
        padding: 8,
        paddingLeft: 20,
        paddingRight: 20,
        borderRadius: 16,
        color: COLORS.white,
        fontWeight: "bold",
        includeFontPadding: false,
        textAlignVertical: "bottom",
        backgroundColor: COLORS.dark
    },
    buttonContainer: {
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-around",
        width: "100%"
    }
});
