package dev.talenthub.apitests;

import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.testng.Assert.assertEquals;
import static org.testng.Assert.assertFalse;
import static org.testng.Assert.assertTrue;

import dev.talenthub.apitests.support.Api;
import dev.talenthub.apitests.support.ApiTest;
import dev.talenthub.apitests.support.Employee;
import dev.talenthub.apitests.support.TestData;
import java.util.List;
import org.testng.annotations.Test;

public class DepartmentsTest extends ApiTest {
    // From the seed data (api/src/seed.ts), in alphabetical order.
    private static final List<String> SEED_DEPARTMENTS =
            List.of("Engineering", "Finance", "HR", "Operations", "Product", "Sales");

    private List<String> departments() {
        return Api.withSession(viewer).get("/departments")
                .then().statusCode(200).body(matchesJsonSchemaInClasspath("schemas/departments.json"))
                .extract().jsonPath().getList("data");
    }

    @Test(description = "lists every seed department once, sorted")
    public void listsSeedDepartmentsSorted() {
        List<String> seedOnly = departments().stream().filter(SEED_DEPARTMENTS::contains).toList();
        assertEquals(seedOnly, SEED_DEPARTMENTS);
    }

    @Test(description = "comes from the data: a new department appears, and disappears with its last employee")
    public void followsTheData() {
        String department = TestData.department();
        assertFalse(departments().contains(department));

        Employee employee = createEmployee(TestData.employee(department));
        assertTrue(departments().contains(department));

        Api.withSession(admin).delete("/employees/" + employee.id()).then().statusCode(204);
        assertFalse(departments().contains(department));
    }
}
