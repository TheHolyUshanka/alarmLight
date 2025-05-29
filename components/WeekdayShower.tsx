import { useState } from "react";
import { Touchable, TouchableOpacity, Text, StyleSheet } from "react-native";
import { COLORS } from "../util";

interface WeekdayShowerProps {
    on: boolean
    name: string
    size: number,
    onClick?: (on: boolean, name: string) => void
}

const WeekdayShower = (props: WeekdayShowerProps) => {
    return (
        <TouchableOpacity 
            style={[ //change color depending if on or off
                styles.container, 
                {backgroundColor: props.on ? COLORS.blue : COLORS.dark}, 
                {borderColor: props.on? COLORS.dark: "black"},
                {height: props.size, width: props.size, borderRadius: props.size}
            ]}
            onPress={props.onClick ? () => props.onClick!(!props.on, props.name) : undefined}
            activeOpacity={props.onClick ? 0.8 : 1} //no fade effect when no function
            disabled={!props.onClick} //disable interaction if no function
            >
            <Text style={[styles.text, {fontSize: props.size/2}]}>
                {props.name[0]}
            </Text>
        </TouchableOpacity>
    );
};

export default WeekdayShower;


const styles = StyleSheet.create({
    container: {
        justifyContent: "center",
        alignItems: "center",
        borderWidth: 1.75,
        borderColor: COLORS.dark,
    },
    text: {
        color: COLORS.white,
        fontWeight: "bold",
    },
});