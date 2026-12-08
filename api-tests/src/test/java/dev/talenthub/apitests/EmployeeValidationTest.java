package dev.talenthub.apitests;

import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasItem;

import dev.talenthub.apitests.support.Api;
import dev.talenthub.apitests.support.ApiTest;
import dev.talenthub.apitests.support.Employee;
import dev.talenthub.apitests.support.TestData;
import java.util.HashMap;
import java.util.Map;
import java.util.function.Consumer;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.DataProvider;
import org.testng.annotations.Test;

// Bad input must be a clear 400 naming the field, never a 500 and never silently accepted.
public class EmployeeValidationTest extends ApiTest {
    private Employee existing;

    @BeforeClass(dependsOnMethods = "logIn")
    public void arrange() {
        existing = createEmployee();
    }

    private static Object[] invalid(String description, Consumer<Map<String, Object>> breakIt, String field) {
        return new Object[] {description, breakIt, field};
    }

    // Each row: what is wrong, how to break a valid body, which field the error must name.
    @DataProvider(name = "invalidCreateBodies")
    public Object[][] invalidCreateBodies() {
        return new Object[][] {
            invalid("missing firstName", b -> b.remove("firstName"), "firstName"),
            invalid("missing lastName", b -> b.remove("lastName"), "lastName"),
            invalid("missing email", b -> b.remove("email"), "email"),
            invalid("missing department", b -> b.remove("department"), "department"),
            invalid("missing jobTitle", b -> b.remove("jobTitle"), "jobTitle"),
            invalid("missing hireDate", b -> b.remove("hireDate"), "hireDate"),
            invalid("whitespace-only name", b -> b.put("firstName", "   "), "firstName"),
            invalid("name over 100 characters", b -> b.put("lastName", "x".repeat(101)), "lastName"),
            invalid("name is a number", b -> b.put("firstName", 42), "firstName"),
            invalid("email without @", b -> b.put("email", "not-an-email"), "email"),
            invalid("email over 254 characters", b -> b.put("email", "a".repeat(250) + "@x.io"), "email"),
            invalid("unknown status", b -> b.put("status", "fired"), "status"),
            invalid("month 13", b -> b.put("hireDate", "2024-13-01"), "hireDate"),
            invalid("Feb 29 in a non-leap year", b -> b.put("hireDate", "2023-02-29"), "hireDate"),
            invalid("date in DD/MM/YYYY", b -> b.put("hireDate", "01/02/2024"), "hireDate"),
            invalid("date with a time", b -> b.put("hireDate", "2024-01-01T10:00:00Z"), "hireDate"),
            invalid("null value", b -> b.put("department", null), "department"),
        };
    }

    @Test(dataProvider = "invalidCreateBodies", description = "invalid create body is 400 naming the field")
    public void invalidCreateIs400(String description, Consumer<Map<String, Object>> breakIt, String field) {
        Map<String, Object> body = TestData.employee();
        breakIt.accept(body);

        Api.withSession(admin).body(body).post("/employees")
                .then()
                .statusCode(400)
                .body(matchesJsonSchemaInClasspath("schemas/error.json"))
                .body("error.code", equalTo("VALIDATION_ERROR"))
                .body("error.details.field", hasItem(field));
    }

    @Test(description = "unknown fields are rejected, including a client trying to choose the id")
    public void unknownFieldsAreRejected() {
        for (String key : new String[] {"id", "fristName", "createdAt"}) {
            Map<String, Object> body = TestData.employee();
            body.put(key, "x");
            Api.withSession(admin).body(body).post("/employees")
                    .then()
                    .statusCode(400)
                    .body("error.details.message", hasItem("Unrecognized key: \"" + key + "\""));
        }
    }

    @Test(description = "malformed JSON is 400 INVALID_JSON")
    public void malformedJson() {
        Api.withSession(admin).body("{\"firstName\": \"Ann\",").post("/employees")
                .then().statusCode(400).body("error.code", equalTo("INVALID_JSON"));
    }

    @Test(description = "JSON that is not an object (array, null, string) is 400")
    public void bodyMustBeAnObject() {
        for (String body : new String[] {"[]", "null", "\"text\""}) {
            Api.withSession(admin).body(body).post("/employees").then().statusCode(400);
        }
    }

    @Test(description = "a non-JSON content type is 415, not a misleading 'fields missing'")
    public void nonJsonIs415() {
        Api.withSession(admin).contentType("text/plain").body("firstName=Ann").post("/employees")
                .then().statusCode(415).body("error.code", equalTo("UNSUPPORTED_MEDIA_TYPE"));
    }

    @Test(description = "a body over the 10kb limit is 413")
    public void hugeBodyIs413() {
        Map<String, Object> body = TestData.employee();
        body.put("jobTitle", "x".repeat(20_000));
        Api.withSession(admin).body(body).post("/employees")
                .then().statusCode(413).body("error.code", equalTo("PAYLOAD_TOO_LARGE"));
    }

    @DataProvider(name = "invalidPatchBodies")
    public Object[][] invalidPatchBodies() {
        Map<String, Object> nullField = new HashMap<>();
        nullField.put("lastName", null);
        return new Object[][] {
            {"empty patch", Map.of()},
            {"unknown status", Map.of("status", "fired")},
            {"null field", nullField},
            {"blank field", Map.of("jobTitle", " ")},
            {"unknown field", Map.of("salary", 100)},
        };
    }

    @Test(dataProvider = "invalidPatchBodies", description = "invalid patch is 400 and changes nothing")
    public void invalidPatchIs400(String description, Map<String, Object> body) {
        Api.withSession(admin).body(body).patch("/employees/" + existing.id())
                .then().statusCode(400).body("error.code", equalTo("VALIDATION_ERROR"));

        Api.withSession(admin).get("/employees/" + existing.id())
                .then().body("updatedAt", equalTo(existing.updatedAt()));
    }
}
