package crm;

import static crm.App.*;

import java.time.*;
import java.util.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
class Seed implements CommandLineRunner {
  final Crm c;

  Seed(Crm c) {
    this.c = c;
  }

  @Transactional
  public void run(String... args) {
    if (c.sql().queryForObject("select count(*) from users", Integer.class) > 0) return;
    String password = env("ADMIN_PASSWORD", "");
    check(password.length() >= 12, "Set ADMIN_PASSWORD (12+ characters)");
    boolean demo = "true".equals(env("DEMO", "false"));
    int admin =
        c.sql()
            .queryForObject(
                "insert into users(name,email,role,password) values(?,?,?,?) returning id",
                Integer.class,
                "Alex Morgan",
                env("ADMIN_EMAIL", "admin@smartcrm.test"),
                "Admin",
                bcrypt.encode(password));
    var rules = Item.of("scoring-rules", "Lead scoring", admin, null);
    rules.data.putAll(Scoring.defaults);
    c.repository().save(rules);
    for (String s :
        List.of("Hot lead", "Assignment", "Inactivity", "Overdue", "Upcoming", "Stage change")) {
      var x = Item.of("automation-rules", s, admin, null);
      x.status = "Enabled";
      c.repository().save(x);
    }
    c.repository().save(Item.of("settings", "Workspace", admin, null));
    String[] topics = {
      "Welcome",
      "Initial sales inquiry",
      "Follow-up",
      "Product introduction",
      "Meeting invitation",
      "Proposal",
      "Thank-you"
    };
    String[] copy = {
      "Welcome to our community! What would you like to explore first?",
      "Which challenges would you most like to solve this quarter?",
      "Have you had a chance to review our discussion?",
      "I’d love to show how our workspace can simplify your sales process.",
      "Would you have time this week for a short product walkthrough?",
      "Could we review the proposal for {{deal}} together?",
      "Thank you for your time today. I look forward to working together."
    };
    for (int i = 0; i < 7; i++) {
      var t = Item.of("email-templates", topics[i], admin, null);
      t.data.put("body", "Hi {{first}},\n\n" + copy[i] + "\n\nBest,\n{{rep}}");
      c.repository().save(t);
    }
    if (!demo) return;
    for (String role : List.of("Manager", "Sales", "Sales"))
      c.sql()
          .update(
              "insert into users(name,email,role,password) values(?,?,?,?)",
              role.equals("Manager")
                  ? "Maya Patel"
                  : c.sql().queryForObject("select count(*) from users", Integer.class) == 2
                      ? "Jordan Lee"
                      : "Nina Chen",
              "member"
                  + c.sql().queryForObject("select count(*) from users", Integer.class)
                  + "@smartcrm.test",
              role,
              bcrypt.encode(UUID.randomUUID().toString()));
    var today = LocalDate.now();
    var companies = new ArrayList<Item>();
    var campaigns = new ArrayList<Item>();
    for (String s :
        "Acme,Orbit Labs,Vertex,Northstar,Lumina,CloudNine,Evergreen,Atlas,Meridian,Beacon,Nova,Clearwater,Helix,Keystone,BluePeak"
            .split(",")) companies.add(c.repository().save(Item.of("companies", s, admin, null)));
    for (String s :
        "Product launch,Partner referrals,Winter summit,Founder webinar,Newsletter".split(",")) {
      var x = Item.of("campaigns", s, admin, null);
      x.status = "Active";
      x.data.put("budget", "2500");
      campaigns.add(c.repository().save(x));
    }
    String[] first =
        "Olivia James Sophia Ethan Ava Daniel Isabella Lucas Mia Noah Charlotte Henry Amelia Leo Grace Liam Emma Felix Aria Ryan Zara Ravi Lena Hugo Ella Theo Lily Alex Isla Owen Clara Omar Priya Alice Ian Jade Ana Milo Lucy Jack Adam Freya Mateo Maya Kyle Eva Nina Aisha Sean Max"
            .split(" ");
    String[] last =
        "Bennett Wilson Carter Kim Thompson Davis Martin Park Scott Nguyen Chen Walker Chen Garcia Taylor Rivera"
            .split(" ");
    for (int i = 0; i < 50; i++) {
      int owner = admin + i % 4;
      var co = companies.get(i % 15);
      var l = Item.of("leads", first[i] + " " + last[i % 16], owner, null);
      l.email =
          first[i].toLowerCase()
              + "@"
              + (i % 4 == 3 ? "gmail.com" : co.name.toLowerCase().replace(" ", "") + ".example");
      l.created = today.minusDays(i < 42 ? (i * i * 7 + i * 13 + i / 2) % 30 : 31 + i % 12);
      l.campaign = campaigns.get(i % 5).id;
      l.status = "Qualified New Contacted New Qualified Contacted Lost Converted".split(" ")[i % 8];
      if (i % 5 != 3) l.company = co.id;
      l.data.put(
          "source",
          "Referral,Website,Social Media,Event,Email Campaign,Website,Direct Inquiry"
              .split(",")[i % 7]);
      l.data.put("engagement", "High Medium Low Low High".split(" ")[i % 5]);
      l.data.put("title", "CEO,Director,Analyst,Designer,VP Sales,Manager".split(",")[i % 6]);
      if (i % 3 != 2) l.data.put("phone", "+1 202 555 01" + (10 + i));
      if (i % 2 == 0)
        l.data.put(
            "activity",
            today
                .minusDays(
                    Math.min(i % 9, java.time.temporal.ChronoUnit.DAYS.between(l.created, today)))
                .toString());
      c.score(l, rules, false);
      c.log(l, "Created", l.name, owner);
      if (i % 5 == 1) {
        l.data.put("phone", "+1 202 555 01" + (10 + i));
        l.data.put("engagement", "High");
        c.score(l, rules, false);
      }
      if (i < 21 || i % 8 == 7) {
        var p = Item.of("contacts", l.name, owner, l.id);
        p.email = l.email;
        p.company = l.company;
        p.data.putAll(l.data);
        c.repository().save(p);
      }
      if (i < 20) {
        var d =
            Item.of("deals", co.name + " · " + (i < 15 ? "Annual plan" : "Expansion"), owner, l.id);
        d.created = today.minusDays(i * 7 % 29);
        d.company = co.id;
        d.campaign = l.campaign;
        d.status = Crm.states.get("deals").split("[|]")[i % 6];
        d.due = today.plusDays(i - 3);
        d.data.put("value", "" + (3500 + i * 950));
        d.data.put("probability", "" + (10 + i % 6 * 15));
        c.repository().save(d);
      }
      if (i < 30) {
        var t =
            Item.of(
                "tasks",
                new String[] {"Follow up with ", "Send proposal to ", "Schedule demo for ", "Call "}
                        [i % 4]
                    + l.name,
                owner,
                l.id);
        t.status = i % 4 == 3 ? "Completed" : "Pending";
        t.due = today.plusDays(i / 3 - 1);
        t.data.put("priority", "High Medium Low".split(" ")[i % 3]);
        c.repository().save(t);
      }
      if (i < 10) {
        var m = Item.of("meetings", "Demo · " + l.name, owner, l.id);
        m.due = today.plusDays(i);
        m.status = "Scheduled";
        m.data.put("time", "10:30");
        c.repository().save(m);
      }
      if (i < 2) c.automate(l, "Assignment", "0", "Lead assigned", false);
    }
  }
}
