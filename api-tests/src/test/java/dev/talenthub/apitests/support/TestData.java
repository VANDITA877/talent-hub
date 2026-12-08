package dev.talenthub.apitests.support;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

// Test data never collides with the seed data, the Playwright suite or other test classes
// running at the same time:
// - its own department ("API <id>"), so counts in the seed departments never change
// - last names starting with "Zz", so they sort after every seed employee
// - emails on a test-only domain, unique per call
public final class TestData {

    public static String uniqueId() {
        return UUID.randomUUID().toString().substring(0, 12);
    }

    public static String department() {
        return "API " + uniqueId();
    }

    // A valid create body. A mutable map, so a test can break one field on purpose.
    public static Map<String, Object> employee(String department) {
        String id = uniqueId();
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("firstName", "Test");
        body.put("lastName", "Zz" + id);
        body.put("email", "api." + id + "@api.test");
        body.put("department", department);
        body.put("jobTitle", "QA Engineer");
        body.put("status", "active");
        body.put("hireDate", "2020-01-01");
        return body;
    }

    public static Map<String, Object> employee() {
        return employee(department());
    }

    private TestData() {}
}
