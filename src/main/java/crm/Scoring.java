package crm;

import static crm.App.*;

import java.time.*;
import java.util.*;

class Scoring {
  static final Map<String, String> defaults = new LinkedHashMap<>();

  static {
    String[] labels = {
      "Business email",
      "Company",
      "Phone",
      "Decision maker",
      "Referral",
      "Website",
      "Event",
      "Medium",
      "High",
      "Recent activity",
      "Inactive",
      "Warm threshold",
      "Hot threshold"
    };
    int[] values = {15, 10, 10, 15, 15, 5, 10, 10, 25, 10, -15, 40, 70};
    for (int i = 0; i < labels.length; i++) defaults.put(labels[i], "" + values[i]);
    defaults.put(
        "Personal domains",
        "gmail.com,yahoo.com,hotmail.com,outlook.com,icloud.com,aol.com,live.com,proton.me,protonmail.com,googlemail.com,mail.com");
  }

  record Result(
      int score,
      String temperature,
      Map<String, Integer> contributions,
      List<String> advice,
      long version) {}

  static Result evaluate(Item x, Item config, LocalDate today) {
    var w = config.data;
    var m = new LinkedHashMap<String, Integer>();
    int warm = Integer.parseInt(w.get("Warm threshold")),
        hot = Integer.parseInt(w.get("Hot threshold"));
    check(warm > 0 && warm < hot && hot <= 100, "Thresholds must satisfy 0 < warm < hot ≤ 100");
    for (String k : defaults.keySet())
      if (!k.equals("Personal domains"))
        check(
            Integer.parseInt(w.get(k)) >= -100 && Integer.parseInt(w.get(k)) <= 100,
            "Weights must be between -100 and 100");
    var personal = Arrays.asList(w.get("Personal domains").toLowerCase().split("\\s*,\\s*"));
    var date = x.get("activity").isBlank() ? null : LocalDate.parse(x.get("activity"));
    check(date == null || !date.isAfter(today), "Activity cannot be in the future");
    boolean inactive = (date == null ? x.created : date).isBefore(today.minusDays(30));
    String source = x.get("source"), level = x.get("engagement");
    boolean company = x.company != null || !x.get("business").isBlank();
    boolean[] flags = {
      !personal.contains(x.email.toLowerCase().split("@")[1]),
      company,
      !x.get("phone").isBlank(),
      x.get("title")
          .matches(
              "(?i).*\\b(ceo|cto|cfo|coo|founder|director|manager|vice president|vp|head"
                  + " of|owner|president)\\b.*"),
      source.equals("Referral"),
      source.equals("Website"),
      source.equals("Event"),
      level.equals("Medium"),
      level.equals("High"),
      date != null && !date.isBefore(today.minusDays(7)),
      inactive
    };
    int i = 0, s = 0;
    for (String k : defaults.keySet()) {
      if (i == flags.length) break;
      if (flags[i++]) {
        int n = Integer.parseInt(w.get(k));
        m.put(k, n);
        s += n;
      }
    }
    var a = new ArrayList<String>();
    a.add(
        s >= hot
            ? "Contact now and schedule a meeting."
            : s >= warm
                ? "Follow up with relevant product information."
                : "Continue nurturing and collect profile details.");
    if (inactive) a.add("Schedule a re-engagement call.");
    if (!company) a.add("Add company information.");
    if (x.get("phone").isBlank()) a.add("Request a phone number.");
    return new Result(
        Math.clamp(s, 0, 100),
        s >= hot ? "HOT" : s >= warm ? "WARM" : "COLD",
        m,
        a,
        config.version + 1);
  }
}
