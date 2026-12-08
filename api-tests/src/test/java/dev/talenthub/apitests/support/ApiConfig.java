package dev.talenthub.apitests.support;

// Where the API is and who to log in as. Defaults match the isolated e2e stack (`pnpm stack:up`
// in e2e/) and the seed's demo users. Override any of them on the command line:
//   ./mvnw test -Dapi.baseUrl=https://talenthub-api.onrender.com
public final class ApiConfig {
    public record Credentials(String email, String password) {}

    public static final String BASE_URL = setting("api.baseUrl", "http://localhost:4100");

    public static final Credentials ADMIN = new Credentials(
            setting("api.adminEmail", "admin@talenthub.dev"),
            setting("api.adminPassword", "talenthub-admin"));

    public static final Credentials VIEWER = new Credentials(
            setting("api.viewerEmail", "viewer@talenthub.dev"),
            setting("api.viewerPassword", "talenthub-viewer"));

    // The API marks the session cookie Secure (HTTPS only) when NODE_ENV=production, which is
    // true in Docker and when deployed. Set to false when testing against `pnpm dev`.
    public static final boolean SECURE_COOKIE = Boolean.parseBoolean(setting("api.secureCookie", "true"));

    private static String setting(String name, String fallback) {
        String value = System.getProperty(name);
        return value == null || value.isBlank() ? fallback : value;
    }

    private ApiConfig() {}
}
