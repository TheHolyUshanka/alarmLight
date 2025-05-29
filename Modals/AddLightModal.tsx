import { Modal, Text, StyleSheet, Button, View, SafeAreaView, Pressable, TextInput } from "react-native";
import { useEffect, useState } from "react";
import DateTimePickerModal from "react-native-modal-datetime-picker";
import WeekdayShower from "../components/WeekdayShower";
import { alarmData, COLORS, formatTime } from "../util";
import Database from "../handlers/Database";

interface addLightModalProps {
    visible: boolean
    closeDown: () => void
}

export default function AddAlarmModal (props: addLightModalProps) {

    //states
    const [showAddLight, setShowAddLight] = useState(false)
    

    return (
        <Modal visible={props.visible} animationType="slide" onRequestClose={props.closeDown} transparent={true}>
            <Pressable  style={styles.alarmModal} onPress={props.closeDown}>
                <View style={styles.alarmContainer}  onStartShouldSetResponder={() => true}>


                    <View style={styles.contentArea}>
                        <View style={styles.timeSelecterContainer}/>
                        <View style={styles.buttonContainer}>
                            {!showAddLight && (<Button title="Add Light" color={COLORS.green} onPress={() => setShowAddLight(pre => !pre)}/>)}
                        </View>
                    </View>



                    <Modal animationType="fade" visible={showAddLight} onRequestClose={() => setShowAddLight(false)} transparent={true}>
                        <Pressable style={styles.lightContainer} onPress={() => setShowAddLight(false)}>
                            <View style={styles.lightBackground}>
                                <View style={styles.lightPopup} onStartShouldSetResponder={() => true}>
                                    <TextInput placeholder="test"/>
                                </View>
                            </View>
                        </Pressable>
                    </Modal>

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
        backgroundColor: "rgba(0,0,0,0.65)", // Dim the background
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
    },
    lightPopup: {
        backgroundColor: COLORS.light,
        borderRadius: 16,
        width: "95%",
        aspectRatio: 5 / 3,
        justifyContent: "center",
        alignItems: "center",
        margin: "auto"
    },
    lightBackground: {
        borderRadius: 16,
        width: "75%",
        height: "60%",
        backgroundColor: "rgba(0,0,0,0.35)", // Dim the background
        margin: "auto"
    },
    lightContainer: {
        borderRadius: 16,
        width: "100%",
        height: "100%",
        margin: "auto"
    }
});
