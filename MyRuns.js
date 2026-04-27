import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert, Keyboard } from 'react-native';
import { TextInput, Button, Card, Title, List, Divider } from 'react-native-paper';
import * as SQLite from 'expo-sqlite';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function MyRuns() {
    const [distance, setDistance] = useState('');
    const [duration, setDuration] = useState('');
    const [runs, setRuns] = useState([]);
    const [db, setDb] = useState(null);

    useEffect(() => {
        async function initDb() {
            const database = await SQLite.openDatabaseAsync('runs.db');
            setDb(database);
            await database.execAsync(`CREATE TABLE IF NOT EXISTS runs (
                id INTEGER PRIMARY KEY NOT NULL,
                date TEXT,
                distance REAL,
                duration INTEGER,
                speed REAL,
                calories INTEGER
            );
         `);
            updateList(database);
        }
        initDb();
    }, []);

    const updateList = async (database) => {
        const result = await database.getAllAsync('SELECT * FROM runs ORDER BY id DESC');
        setRuns(result);
    };

    const saveRun = async () => {
        const distNum = parseFloat(distance);
        const durNum = parseInt(duration);

        if (isNaN(distNum) || isNaN(durNum) || distNum <= 0) {
            Alert.alert('Invalid input', 'Please enter a valid distance and duration.');
            return;
        }

        const avgSpeed = distNum / (durNum / 60);

        const estimatedCalories = distNum * 70;

        const today = new Date().toLocaleDateString('fi-FI');

        if (db) {
            await db.runAsync(
                'INSERT INTO runs (date, distance, duration, speed, calories) VALUES (?, ?, ?, ?, ?)',
                [today, distNum, durNum, avgSpeed.toFixed(2), estimatedCalories.toFixed()]
            );
            setDistance('');
            setDuration('');
            updateList(db);
            Keyboard.dismiss();
            Alert.alert('Run saved!', `Your average speed was ${avgSpeed.toFixed(2)} km/h.`);
        }
    };

    const deleteRun = async (id) => {
        Alert.alert('Delete run', 'Are you sure you want to delete this run?', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    if (db) {
                        await db.runAsync('DELETE FROM runs WHERE id = ?', [id]);
                        updateList(db);
                    }
                }
            }
        ])
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>
                <Card style={styles.card}>
                    <Card.Content>
                        <Title>New Run</Title>
                        <TextInput label="Distance (km)" value={distance} onChangeText={setDistance} keyboardType="numeric" mode="outlined" style={styles.input} />
                        <TextInput label="Duration (min)" value={duration} onChangeText={setDuration} keyboardType="numeric" mode="outlined" style={styles.input} />
                        <Button mode="contained" onPress={saveRun} buttonColor='#e9074b'>Save</Button>
                    </Card.Content>
                </Card>

                <ScrollView style={styles.list}>
                    {runs.map((item) => (
                        <React.Fragment key={item.id}>
                            <List.Item
                                title={`${item.date}: ${item.distance} km`}
                                description={`${item.duration} min | ${item.speed} km/h | ${item.calories} kcal`}
                                left={props => <List.Icon {...props} icon="run" />}
                                right={props => (
                                    <Button
                                        icon='trash-can-outline'
                                        textColor='red'
                                        onPress={() => deleteRun(item.id)}
                                    />
                                )}
                            />
                            <Divider />
                        </React.Fragment>
                    ))}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container:
    {
        flex: 1,
        padding: 10,
        backgroundColor: '#f5f5f5'
    },

    content: {
        flex: 1,
        padding: 10,
    },

    card:
    {
        marginBottom: 20,
        elevation: 4
    },

    input:
    {
        marginBottom: 10
    },

    list:
    {
        flex: 1
    }
});