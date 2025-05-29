import React, { useEffect, useState } from "react";
import { Button, StyleSheet, Text, View, SafeAreaView, StatusBar, FlatList  } from "react-native";
import Slider from "@react-native-community/slider";
import { alarmData, COLORS, compareTimes, testKeyLightToggle } from "./util";
import AlarmComponent from "./components/AlarmComponent";
import databaseHandler from "./handlers/Database"
import AddAlarmModal from "./Modals/AddAlarmModal";
import AddLightModal from "./Modals/AddLightModal";
import Database from "./handlers/Database";
import ChangeAlarmModal from "./Modals/ChangeAlarmModal";
import changeNavigationBarColor from 'react-native-navigation-bar-color';


type modalState = "addLight" | "addAlarm" | "updateAlarm" | ""


export default function App() {

  //set current popup window to show
  const [currentModal, setCurrentModal] = useState<modalState>("")

  //set alarms to show
  const [alarms, setAlarms] = useState<alarmData[]>([])

  //set which alarm is being updated
  const [alarmToChange, setAlarmToChange] = useState<alarmData>()


  useEffect(() => {
    //changeNavigationBarColor('#000000', true); //change the bottom of android nav menu. Does not currently work, wait til after Expor eject and try again.

    Database.getAlarms()
      .then((e) => e.sort(compareTimes))
      .then((e) => setAlarms(e))

  }, [])
  

  return (
    <SafeAreaView  style={styles.container}>
      
      <StatusBar barStyle="light-content" backgroundColor={COLORS.light} translucent={false} />
      <Text style={styles.header}>Light Alarm</Text>

      <FlatList
        style={styles.alarmScroller}
        data={alarms}
        keyExtractor={(item, index) => index.toString()}
        contentContainerStyle={styles.alarm}
        showsVerticalScrollIndicator={false} //hide vertical scrollbar
        showsHorizontalScrollIndicator={false} //hide horizontal scrollbar
        renderItem={({ item }) => <AlarmComponent alarm={item} openSettings={() => {setCurrentModal("updateAlarm"); setAlarmToChange(item)}}/>}
      />

      <View style={styles.inputBox}>
        <Button 
          title="  Add Alarm  "
          onPress={() => setCurrentModal("addAlarm")}
          color={COLORS.blue}
          />
        <Button 
          title="Change Light" 
          onPress={() => setCurrentModal("addLight")}
          color={COLORS.green}/>
      </View>

      <AddLightModal visible={currentModal === "addLight"} closeDown={() => setCurrentModal("")}/>
      <AddAlarmModal visible={currentModal === "addAlarm"} closeDown={() => setCurrentModal("")} updateAlarms={setAlarms}/>
      <ChangeAlarmModal visible={currentModal === "updateAlarm"} closeDown={() => setCurrentModal("")} updateAlarms={setAlarms} alarm={alarmToChange?alarmToChange:alarms[0]}/>

    </SafeAreaView >
  );
}


//<Button title="test" onPress={() => testKeyLightToggle("192.168.0.11")}/>

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.dark,
  },
  header: {
    textAlign: "center",
    fontSize: 24,
    fontWeight: "bold",
    color: COLORS.white,
    padding: 8,
    backgroundColor: COLORS.light,
  },
  alarmScroller: {
    flex: 1,
    width: "100%",
    backgroundColor: COLORS.dark,
  },
  alarm: {
    gap: 16,
    paddingVertical: 16,
    alignSelf: "center",
  },
  inputBox: {
    display: "flex",
    flexDirection: "row",
    backgroundColor: COLORS.light,
    justifyContent: "space-evenly",
    alignItems: "center",
    paddingTop: "4%",
    paddingBottom: "4%"
  },
});
