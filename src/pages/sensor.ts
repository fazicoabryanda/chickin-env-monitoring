import type { APIRoute } from "astro";

export const POST: APIRoute = async ({ request, locals }) => {
  try {
    const data = await request.json();

    // Validasi data
    if (
      !data.deviceId ||
      data.temperature === undefined ||
      data.humidity === undefined
    ) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json" },
        },
      );
    }

    // Simpan ke D1
    const db = (locals as any)?.DB;
    if (!db) {
      return new Response(JSON.stringify({ error: "Database not available" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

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

    return new Response(
      JSON.stringify({ success: true, message: "Data logged" }),
      {
        status: 200,
        headers: { "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    console.error("API Error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};

export const GET: APIRoute = async ({ request, locals }) => {
  try {
    const url = new URL(request.url);
    const deviceId = url.searchParams.get("deviceId");
    const db = (locals as any)?.DB;

    if (!db) {
      return new Response(JSON.stringify({ error: "Database not available" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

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

    return new Response(JSON.stringify(result.results || []), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Query Error:", error);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
};
