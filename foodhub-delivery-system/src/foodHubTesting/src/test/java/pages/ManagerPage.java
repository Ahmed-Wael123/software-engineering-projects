package pages;

import org.openqa.selenium.By;
import org.openqa.selenium.WebDriver;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;

public class ManagerPage {
    private WebDriver driver;
    private WebDriverWait wait;

    private By ordersTab = By.cssSelector("button[data-t='orders']");
    private By menuTab = By.cssSelector("button[data-t='menu']");

    private static final int STEP_DELAY_MS = 500;

    public ManagerPage(WebDriver driver, WebDriverWait wait) {
        this.driver = driver;
        this.wait = wait;
    }

    private void pause() {
        try {
            Thread.sleep(STEP_DELAY_MS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    public void openManagerOrders() {
        driver.get("http://localhost:3000/#/manager");
        pause();
        if (!driver.findElements(ordersTab).isEmpty()) {
            wait.until(ExpectedConditions.elementToBeClickable(ordersTab)).click();
            pause();
        }
    }

    public void openManagerMenu() {
        driver.get("http://localhost:3000/#/manager");
        pause();
        wait.until(ExpectedConditions.elementToBeClickable(menuTab)).click();
        pause();
    }

    public void acceptFirstPendingOrder() {
        By acceptBtn = By.cssSelector("button.act[data-a='accept']");
        wait.until(ExpectedConditions.elementToBeClickable(acceptBtn)).click();
        pause();
    }

    public void rejectFirstPendingOrder() {
        By rejectBtn = By.cssSelector("button.act[data-a='reject']");
        wait.until(ExpectedConditions.elementToBeClickable(rejectBtn)).click();
        pause();
    }

    public void assignFirstAcceptedOrderToDriver() {
        By selectLocator = By.cssSelector("select.dm");
        By assignBtn = By.cssSelector("button.asg");
        wait.until(ExpectedConditions.elementToBeClickable(selectLocator)).click();
        pause();
        By firstDriverOption = By.xpath("//select[contains(@class,'dm')]/option[normalize-space(@value)!=''][1]");
        wait.until(ExpectedConditions.elementToBeClickable(firstDriverOption)).click();
        pause();
        wait.until(ExpectedConditions.elementToBeClickable(assignBtn)).click();
        pause();
    }

    public boolean isStatusTextPresent(String statusText) {
        By statusLocator = By.xpath("//span[contains(@class,'badge') and normalize-space()='" + statusText + "']");
        return wait.until(ExpectedConditions.visibilityOfElementLocated(statusLocator)).isDisplayed();
    }
}
