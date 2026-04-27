import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Text, Alert } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_DEFAULT } from 'react-native-maps';
import * as Location from 'expo-location';
import { Button, Card, Title } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as SQLite from 'expo-sqlite';

export default function MapScreen() {
    const [location, setLocation] = useState(null);
    const [isTracking, setIsTracking] = useState(false);
    const [route, setRoute] = useState([]);
    const [totalDistance, setTotalDistance] = useState(0);
    const [seconds, setSeconds] = useState(0);

    const mapRef = useRef(null);
    const locationSubscription = useRef(null);

    useEffect(() => {
        (async () => {
            let { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert('Permission denied', 'Allow location access to track your runs.');
                return;
            }

            let initialLocation = await Location.getCurrentPositionAsync({});
            setLocation(initialLocation.coords);
        })();

        return () => stopTracking();
    }, []);

    const startTracking = async () => {
        setRoute([]);
        setTotalDistance(0);
        setIsTracking(true);

        locationSubscription.current = await Location.watchPositionAsync(
            {
                accuracy: Location.Accuracy.High,
                timeInterval: 5000,
                distanceInterval: 10,
            },
            (newLocation) => {
                const { latitude, longitude } = newLocation.coords;
                const newCoord = { latitude, longitude };

                setRoute((prevCoords) => {
                    if (prevCoords.length > 0) {
                        const lastCoord = prevCoords[prevCoords.length - 1];
                        const distanceGap = calculateDistance(lastCoord, newCoord);
                        setTotalDistance((prevDistance) => prevDistance + distanceGap);
                    }
                    return [...prevCoords, newCoord];
                });

                setLocation(newLocation.coords);
            }
        );
    };

    const stopTracking = () => {
        if (locationSubscription.current) {
            locationSubscription.current.remove();
            locationSubscription.current = null;
        }
        setIsTracking(false);
        if (totalDistance > 0) {
            Alert.alert(
                'Run finished!',
                `Distance: ${totalDistance.toFixed(2)} km\nTime: ${Math.floor(seconds / 60)} min`,
                [
                    { text: 'Discard', style: 'cancel' },
                    { text: 'Save', onPress: saveToDatabase }
                ]
            );
        }
    };

    const saveToDatabase = async () => {
        const db = await SQLite.openDatabaseAsync('runs.db');
        const today = new Date().toLocaleDateString('fi-FI');
        const durationMin = seconds / 60;
        const avgSpeed = totalDistance / (durationMin / 60);
        const calories = totalDistance * 70;

        await db.runAsync(
            'INSERT INTO runs (date, distance, duration, speed, calories) VALUES (?, ?, ?, ?, ?)',
            [today, totalDistance.toFixed(2), Math.round(durationMin), avgSpeed.toFixed(2), Math.round(calories)]
        );

        Alert.alert('Saved!', 'Your run has been added to history.');
    };

    const calculateDistance = (prevCoord, newCoord) => {
        const lat1 = prevCoord.latitude;
        const lon1 = prevCoord.longitude;
        const lat2 = newCoord.latitude;
        const lon2 = newCoord.longitude;

        const R = 6371;
        const dLat = (lat2 - lat1) * Math.PI / 180;
        const dLon = (lon2 - lon1) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c;
    };

    const formatTime = (secs) => {
        const mins = Math.floor(secs / 60);
        const s = secs % 60;
        return `${mins}:${s < 10 ? '0' : ''}${s}`;
    };

    return (
        <SafeAreaView style={styles.container}>
            {location ? (
                <MapView
                    provider={PROVIDER_DEFAULT}
                    ref={mapRef}
                    style={styles.map}
                    initialRegion={{
                        latitude: location.latitude,
                        longitude: location.longitude,
                        latitudeDelta: 0.01,
                        longitudeDelta: 0.01,
                    }}
                    showsUserLocation={true}
                    followsUserLocation={true}
                >
                    <Polyline coordinates={route} strokeWidth={5} strokeColor='#0004ee' />
                </MapView>
            ) : (
                <View style={styles.loading}>
                    <Text>Loading map...</Text>
                </View>
            )}
            <Card style={styles.statsCard}>
                <Card.Content>
                    <View style={styles.statsRow}>
                        <Title>{totalDistance.toFixed(2)} km</Title>
                        <Title>{formatTime(seconds)}</Title>
                    </View>
                    <Button
                        mode="contained"
                        onPress={isTracking ? stopTracking : startTracking}
                        buttonColor={isTracking ? '#B00020' : '#6200ee'}
                        icon={isTracking ? 'stop' : 'play'}
                    >
                        {isTracking ? 'Stop Run' : 'Start Run'}
                    </Button>
                </Card.Content>
            </Card>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container:
    {
        flex: 1
    },

    map:
    {
        flex: 1
    },

    loading:
    {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center'
    },

    statsRow: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        marginBottom: 10
    },

    statsCard: {
        position: 'absolute',
        bottom: 20,
        left: 20,
        right: 20,
        elevation: 5,
        borderRadius: 15
    }
});