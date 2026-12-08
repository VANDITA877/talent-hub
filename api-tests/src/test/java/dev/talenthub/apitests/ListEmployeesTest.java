package dev.talenthub.apitests;

import static io.restassured.module.jsv.JsonSchemaValidator.matchesJsonSchemaInClasspath;
import static org.hamcrest.Matchers.equalTo;
import static org.testng.Assert.assertEquals;

import dev.talenthub.apitests.support.Api;
import dev.talenthub.apitests.support.ApiTest;
import dev.talenthub.apitests.support.TestData;
import io.restassured.path.json.JsonPath;
import io.restassured.specification.RequestSpecification;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.testng.annotations.BeforeClass;
import org.testng.annotations.DataProvider;
import org.testng.annotations.Test;

// Five known employees in a department of their own, so every expected list is exact.
public class ListEmployeesTest extends ApiTest {
    private String department;
    private String deshEmail;

    @BeforeClass(dependsOnMethods = "logIn")
    public void arrange() {
        department = TestData.department();
        add("Asha", "Zzmehta", "active", "2019-03-01");
        add("Bilal", "Zzkhan", "inactive", "2021-07-15");
        add("Chen", "Zzkhan", "active", "2018-01-10"); // same last name: first name decides
        add("Dev", "Zzrao", "active", "2022-11-30");
        deshEmail = add("Esha", "Zzdsouza", "inactive", "2020-05-05");
    }

    private String add(String firstName, String lastName, String status, String hireDate) {
        Map<String, Object> body = TestData.employee(department);
        body.putAll(Map.of("firstName", firstName, "lastName", lastName, "status", status, "hireDate", hireDate));
        return createEmployee(body).email();
    }

    // Our department only, plus whatever the test adds.
    private RequestSpecification inOurDepartment() {
        return Api.withSession(admin).queryParam("department", department);
    }

    private static List<String> firstNames(JsonPath page) {
        return page.getList("data.firstName");
    }

    @Test(description = "the default page: 20 per page, from the start, matching the schema")
    public void defaultPage() {
        Api.withSession(admin).get("/employees")
                .then()
                .statusCode(200)
                .body(matchesJsonSchemaInClasspath("schemas/employee-list.json"))
                .body("limit", equalTo(20))
                .body("offset", equalTo(0));
    }

    @Test(description = "default sort is last name, then first name, A to Z")
    public void defaultSortIsLastNameThenFirstName() {
        JsonPath page = inOurDepartment().get("/employees").then().statusCode(200).extract().jsonPath();
        assertEquals(page.getInt("total"), 5);
        assertEquals(firstNames(page), List.of("Esha", "Bilal", "Chen", "Asha", "Dev"));
    }

    @Test(description = "sort by hire date, newest first")
    public void sortByHireDateDesc() {
        JsonPath page = inOurDepartment().queryParam("sort", "hireDate").queryParam("order", "desc")
                .get("/employees").then().statusCode(200).extract().jsonPath();
        assertEquals(firstNames(page), List.of("Dev", "Bilal", "Esha", "Asha", "Chen"));
    }

    @Test(description = "department filter ignores case")
    public void departmentFilterIgnoresCase() {
        Api.withSession(admin).queryParam("department", department.toUpperCase()).get("/employees")
                .then().statusCode(200).body("total", equalTo(5));
    }

    @Test(description = "status filter, combined with department")
    public void statusFilter() {
        JsonPath page = inOurDepartment().queryParam("status", "inactive")
                .get("/employees").then().statusCode(200).extract().jsonPath();
        assertEquals(firstNames(page), List.of("Esha", "Bilal"));
        assertEquals(page.getInt("total"), 2);
    }

    @Test(description = "pages of 2 cover everyone exactly once, and total stays the same")
    public void paginationCoversEveryoneOnce() {
        List<String> seen = new ArrayList<>();
        for (int offset = 0; offset < 6; offset += 2) {
            JsonPath page = inOurDepartment().queryParam("limit", 2).queryParam("offset", offset)
                    .get("/employees").then().statusCode(200).extract().jsonPath();
            assertEquals(page.getInt("total"), 5, "total is for all pages, not this page");
            seen.addAll(firstNames(page));
        }
        assertEquals(seen, List.of("Esha", "Bilal", "Chen", "Asha", "Dev"));
    }

    @Test(description = "an offset past the end gives an empty page with the real total")
    public void offsetPastTheEnd() {
        JsonPath page = inOurDepartment().queryParam("offset", 50)
                .get("/employees").then().statusCode(200).extract().jsonPath();
        assertEquals(firstNames(page), List.of());
        assertEquals(page.getInt("total"), 5);
    }

    @DataProvider(name = "searches")
    public Object[][] searches() {
        return new Object[][] {
            {"last name, any case", "ZZKHAN", List.of("Bilal", "Chen")},
            {"part of a name", "mehT", List.of("Asha")},
            {"full name", "Chen Zzkhan", List.of("Chen")},
            {"surrounding spaces ignored", "  zzrao  ", List.of("Dev")},
            {"no match", "nobody-by-this-name", List.of()},
        };
    }

    @Test(dataProvider = "searches", description = "q searches names and email")
    public void search(String description, String q, List<String> expected) {
        JsonPath page = inOurDepartment().queryParam("q", q)
                .get("/employees").then().statusCode(200).extract().jsonPath();
        assertEquals(firstNames(page), expected);
    }

    @Test(description = "q matches email")
    public void searchByEmail() {
        // Emails are unique, so this needs no department filter.
        Api.withSession(admin).queryParam("q", deshEmail).get("/employees")
                .then().statusCode(200).body("total", equalTo(1)).body("data[0].firstName", equalTo("Esha"));
    }

    @Test(description = "% and _ in a search are plain text, not SQL wildcards")
    public void likeWildcardsAreLiteral() {
        String dept = TestData.department();
        for (String lastName : new String[] {"Zz100%", "Zz100x", "Zz_a", "Zzba"}) {
            Map<String, Object> body = TestData.employee(dept);
            body.put("lastName", lastName);
            createEmployee(body);
        }
        // As wildcards, "100%" would match both Zz100 names and "z_a" both Zz?a names.
        for (String[] searchAndOnlyMatch : new String[][] {{"100%", "Zz100%"}, {"z_a", "Zz_a"}}) {
            Api.withSession(admin).queryParam("department", dept).queryParam("q", searchAndOnlyMatch[0])
                    .get("/employees")
                    .then().statusCode(200).body("data.lastName", equalTo(List.of(searchAndOnlyMatch[1])));
        }
    }

    @Test(description = "SQL in a search is just text: no results, no error, table intact")
    public void sqlInjectionInSearch() {
        Api.withSession(admin).queryParam("q", "x'; DROP TABLE employees; --").get("/employees")
                .then().statusCode(200).body("total", equalTo(0));
        Api.withSession(admin).queryParam("q", "' OR '1'='1").get("/employees")
                .then().statusCode(200).body("total", equalTo(0));

        inOurDepartment().get("/employees").then().statusCode(200).body("total", equalTo(5));
    }

    @DataProvider(name = "invalidQueries")
    public Object[][] invalidQueries() {
        return new Object[][] {
            {"limit", "0"}, {"limit", "101"}, {"limit", "abc"}, {"limit", "1.5"},
            {"offset", "-1"}, {"sort", "password"}, {"order", "up"}, {"status", "fired"}, {"foo", "bar"},
        };
    }

    @Test(dataProvider = "invalidQueries", description = "invalid query parameters are 400, not ignored")
    public void invalidQueryIs400(String name, String value) {
        Api.withSession(admin).queryParam(name, value).get("/employees")
                .then().statusCode(400).body("error.code", equalTo("VALIDATION_ERROR"));
    }
}
