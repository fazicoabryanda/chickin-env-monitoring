import mqtt, { MqttClient } from "mqtt";

export interface SensorData {
  deviceId: string;
  temperature: number;
  humidity: number;
  location?: string;
}

export interface DbEnv {
  DB: D1Database;
}

// Subscribe ke MQTT dan log ke D1
export async function setupMqttLogger(
  env: DbEnv & { MQTT_BROKER: string; MQTT_TOPIC: string },
) {
  const client: MqttClient = mqtt.connect(env.MQTT_BROKER);

  client.on("connect", () => {
    console.log("Connected to MQTT broker");
    client.subscribe(env.MQTT_TOPIC, (err) => {
      if (err) console.error("Subscribe error:", err);
      else console.log(`Subscribed to ${env.MQTT_TOPIC}`);
    });
  });

  client.on("message", async (topic: string, message: Buffer) => {
    try {
      const data: SensorData = JSON.parse(message.toString());

      // Simpan ke D1
      await logSensorData(env.DB, data);
      console.log(
        `Logged: ${data.deviceId} - Temp: ${data.temperature}°C, Humidity: ${data.humidity}%`,
      );
    } catch (error) {
      console.error("Error processing MQTT message:", error);
    }
  });

  client.on("error", (error) => {
    console.error("MQTT error:", error);
  });
}

// Fungsi untuk menyimpan data sensor ke D1
export async function logSensorData(
  db: D1Database,
  data: SensorData,
): Promise<void> {
  try {
    // Update atau insert device
    await db
      .prepare(
        `INSERT INTO devices (id, name, location, last_seen) 
         VALUES (?, ?, ?, CURRENT_TIMESTAMP)
         ON CONFLICT(id) DO UPDATE SET last_seen = CURRENT_TIMESTAMP`,
      )
      .bind(data.deviceId, data.deviceId, data.location || null)
      .run();

    // Insert sensor reading
    await db
      .prepare(
        `INSERT INTO sensor_readings (device_id, temperature, humidity, location) 
         VALUES (?, ?, ?, ?)`,
      )
      .bind(
        data.deviceId,
        data.temperature,
        data.humidity,
        data.location || null,
      )
      .run();
  } catch (error) {
    console.error("Database error:", error);
    throw error;
  }
}

// Query data terbaru
export async function getLatestReadings(
  db: D1Database,
  deviceId?: string,
): Promise<any[]> {
  try {
    let query = `
      SELECT id, device_id, temperature, humidity, location, timestamp 
      FROM sensor_readings
    `;
    const params: any[] = [];

    if (deviceId) {
      query += ` WHERE device_id = ? `;
      params.push(deviceId);
    }

    query += ` ORDER BY timestamp DESC LIMIT 100`;

    const result = await db
      .prepare(query)
      .bind(...params)
      .all();
    return result.results || [];
  } catch (error) {
    console.error("Query error:", error);
    throw error;
  }
}

// Query statistik per device
export async function getDeviceStats(
  db: D1Database,
  deviceId: string,
): Promise<any> {
  try {
    const result = await db
      .prepare(
        `
      SELECT 
        device_id,
        COUNT(*) as readings_count,
        AVG(temperature) as avg_temp,
        MAX(temperature) as max_temp,
        MIN(temperature) as min_temp,
        AVG(humidity) as avg_humidity,
        MAX(humidity) as max_humidity,
        MIN(humidity) as min_humidity,
        MAX(timestamp) as last_reading
      FROM sensor_readings
      WHERE device_id = ?
      GROUP BY device_id
      `,
      )
      .bind(deviceId)
      .first();

    return result;
  } catch (error) {
    console.error("Stats query error:", error);
    throw error;
  }
}
