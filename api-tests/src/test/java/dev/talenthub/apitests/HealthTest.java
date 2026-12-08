package dev.talenthub.apitests;

import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;

import dev.talenthub.apitests.support.Api;
import org.testng.annotations.Test;

public class HealthTest {

    @Test(description = "/health is public and reports the database as up")
    public void healthIsPublicAndReportsDatabase() {
        Api.anonymous()
                .get("/health")
                .then()
                .statusCode(200)
                .body("status", equalTo("ok"))
                .body("db", equalTo("up"));
    }

    @Test(description = "an unknown route is a JSON 404, not an HTML page")
    public void unknownRouteIsJson404() {
        Api.anonymous()
                .get("/no-such-route")
                .then()
                .statusCode(404)
                .contentType("application/json")
                .body(matchesJsonSchemaInClasspath("schemas/error.json"))
                .body("error.code", equalTo("ROUTE_NOT_FOUND"));
    }

    @Test(description = "responses don't advertise the server framework")
    public void noPoweredByHeader() {
        Api.anonymous().get("/health").then().header("X-Powered-By", nullValue());
    }
}
